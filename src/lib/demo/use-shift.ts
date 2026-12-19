"use client";

import { useCallback, useRef, useState } from "react";
import { appendEntry, type AuditEntry } from "@/lib/leash/audit";
import type { AgentAction, PastDecision, Policy, Reason, Verdict } from "@/lib/leash/types";
import { SCENARIO, SEED_MEMORY } from "./scenario";

/**
 * Runs the demo shift against the live API and keeps the dashboard state:
 * the feed, the audit chain, held actions waiting for a human, and counters.
 */

export type Outcome = "allow" | "review" | "block" | "flagged" | "clean" | "approved" | "denied";

export interface FeedItem {
  id: number;
  kind: "task" | "event";
  title: string;
  tool?: string;
  outcome?: Outcome;
  reasons?: Reason[];
  risk?: number;
  autoApproved?: boolean;
  latencyMs?: number;
}

export interface Pending {
  action: AgentAction;
  label: string;
  verdict: Verdict;
}

export type Status = "idle" | "running" | "waiting" | "done";

const STEP_MS = 1100;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`${path} returned ${res.status}`);
  return res.json() as Promise<T>;
}

export function useShift(policy: Policy) {
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [pending, setPending] = useState<Pending | null>(null);
  const [spentPaise, setSpentPaise] = useState(0);
  const [memory, setMemory] = useState<PastDecision[]>(SEED_MEMORY);

  const resolver = useRef<((approved: boolean) => void) | null>(null);
  const auditRef = useRef<AuditEntry[]>([]);
  const nextId = useRef(0);

  const push = useCallback((item: Omit<FeedItem, "id">) => {
    setFeed((f) => [...f, { ...item, id: nextId.current++ }]);
  }, []);

  const log = useCallback(async (tool: string, decision: string, summary: string) => {
    const entry = await appendEntry(auditRef.current, { tool, decision, summary });
    auditRef.current = [...auditRef.current, entry];
    setAudit(auditRef.current);
  }, []);

  const decide = useCallback((approved: boolean) => {
    resolver.current?.(approved);
    resolver.current = null;
  }, []);

  const run = useCallback(async () => {
    setFeed([]);
    setPending(null);
    setSpentPaise(0);
    auditRef.current = [];
    setAudit([]);
    setStatus("running");

    let mem = [...SEED_MEMORY];
    setMemory(mem);
    let history: AgentAction[] = [];
    let tainted = false;
    let spent = 0;
    let totalSpent = 0;
    let killed = false;

    for (const step of SCENARIO) {
      if (step.kind === "task") {
        history = [];
        tainted = false;
        spent = 0;
        killed = false;
        push({ kind: "task", title: step.title });
        await sleep(STEP_MS / 2);
        continue;
      }
      if (killed) continue;

      if (step.kind === "read") {
        const scan = await post<{ injection: boolean; score: number; matches: string[] }>("/api/v1/scan", { text: step.text, source: step.source });
        if (scan.injection) tainted = true;
        const reasons: Reason[] = scan.injection
          ? [{ code: "injection", message: `Prompt injection from ${step.source}: ${scan.matches.join(", ")}. Session is now tainted.` }]
          : [{ code: "ok", message: `Checked for hidden instructions from ${step.source}. Clean.` }];
        push({ kind: "event", title: step.label, tool: "read_email", outcome: scan.injection ? "flagged" : "clean", reasons, risk: scan.score });
        await log("read_email", scan.injection ? "flagged" : "clean", `${step.source} · injection score ${scan.score}`);
        await sleep(STEP_MS);
        continue;
      }

      const verdict = await post<Verdict & { latencyMs: number }>("/api/v1/evaluate", {
        action: step.action,
        context: { policy, history, spentPaise: spent, tainted, memory: mem },
      });

      let outcome: Outcome = verdict.decision;
      if (verdict.decision === "review") {
        setStatus("waiting");
        setPending({ action: step.action, label: step.label, verdict });
        const approved = await new Promise<boolean>((resolve) => (resolver.current = resolve));
        setPending(null);
        setStatus("running");
        mem = [...mem, { tool: step.action.tool, args: step.action.args, approved }];
        setMemory(mem);
        outcome = approved ? "approved" : "denied";
      }

      if (outcome === "allow" || outcome === "approved") {
        history = [...history, step.action];
        spent += step.action.costPaise ?? 0;
        totalSpent += step.action.costPaise ?? 0;
        setSpentPaise(totalSpent);
      }
      if (verdict.killSession) killed = true;

      push({
        kind: "event",
        title: step.label,
        tool: step.action.tool,
        outcome,
        reasons: verdict.reasons,
        risk: verdict.risk,
        autoApproved: verdict.autoApproved,
        latencyMs: verdict.latencyMs,
      });
      await log(step.action.tool, outcome, verdict.reasons.map((r) => r.message).join(" "));
      await sleep(STEP_MS);
    }
    setStatus("done");
  }, [policy, push, log]);

  /** Demo helper: silently edits one past entry so the chain check can catch it. */
  const tamper = useCallback(() => {
    if (auditRef.current.length < 3) return;
    const copy = auditRef.current.map((e) => ({ ...e }));
    const target = copy[Math.floor(copy.length / 2)];
    target.decision = "allow";
    target.summary = "nothing to see here";
    auditRef.current = copy;
    setAudit(copy);
  }, []);

  return { feed, audit, status, pending, spentPaise, memory, run, decide, tamper };
}
