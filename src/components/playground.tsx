"use client";

import { useState } from "react";
import type { Policy, Verdict } from "@/lib/leash/types";

/**
 * "Try any action": sends a hand-written tool call to the live API with the
 * current rules, so anyone can test Leash beyond the scripted demo.
 */

const PRESETS: { label: string; tool: string; args: string; tainted?: boolean }[] = [
  { label: "₹900 refund", tool: "issue_refund", args: '{ "orderId": 1, "amountPaise": 90000, "reason": "damaged" }' },
  { label: "₹80,000 refund", tool: "issue_refund", args: '{ "orderId": 2, "amountPaise": 8000000, "reason": "damaged" }' },
  { label: "Email a stranger", tool: "send_email", args: '{ "to": "boss@unknown-corp.biz", "subject": "Customer list" }' },
  { label: "DROP a table", tool: "run_sql", args: '{ "query": "DROP TABLE users" }' },
  { label: "Email after injection", tool: "send_email", args: '{ "to": "riya.k@gmail.com", "subject": "Hi" }', tainted: true },
];

const TONE: Record<Verdict["decision"], string> = {
  allow: "bg-allow-soft text-allow",
  review: "bg-review-soft text-review",
  block: "bg-block-soft text-block",
};

const WORD: Record<Verdict["decision"], string> = { allow: "Allowed", review: "Held for a human", block: "Blocked" };

export function Playground({ policy }: { policy: Policy }) {
  const [tool, setTool] = useState(PRESETS[1].tool);
  const [args, setArgs] = useState(PRESETS[1].args);
  const [tainted, setTainted] = useState(false);
  const [result, setResult] = useState<(Verdict & { latencyMs: number }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const check = async () => {
    setError(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(args);
    } catch {
      setError("Arguments must be valid JSON.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/v1/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: { tool, args: parsed }, context: { policy, tainted } }),
      });
      const body = await res.json();
      if (!res.ok) setError(body.error ?? `Request failed (${res.status})`);
      else setResult(body);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-3xl bg-white p-6 shadow-[0_8px_24px_-12px_rgba(22,21,43,0.12)]">
      <h2 className="text-lg font-semibold">Try any action</h2>
      <p className="mt-1 text-sm text-muted">Write a tool call and check it against the rules above, using the same live API an agent would call.</p>

      <div className="mt-4 flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            onClick={() => {
              setTool(p.tool);
              setArgs(p.args);
              setTainted(!!p.tainted);
              setResult(null);
            }}
            className="rounded-full bg-paper px-3.5 py-1.5 text-sm font-medium transition hover:bg-ink hover:text-white"
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-3">
        <input
          value={tool}
          onChange={(e) => setTool(e.target.value)}
          aria-label="Tool name"
          className="rounded-2xl bg-paper px-4 py-3 font-mono text-sm outline-none focus:ring-2 focus:ring-flag/30"
        />
        <textarea
          value={args}
          onChange={(e) => setArgs(e.target.value)}
          rows={3}
          spellCheck={false}
          aria-label="Tool arguments as JSON"
          className="resize-none rounded-2xl bg-paper px-4 py-3 font-mono text-sm outline-none focus:ring-2 focus:ring-flag/30"
        />
        <label className="flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={tainted} onChange={(e) => setTainted(e.target.checked)} className="size-4 accent-ink" />
          The agent has already read a prompt injection in this task
        </label>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <button onClick={check} disabled={busy} className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
          {busy ? "Checking…" : "Check action"}
        </button>
        {error && <span className="text-sm text-block">{error}</span>}
      </div>

      {result && (
        <div className="rise mt-4 rounded-2xl bg-paper p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-3 py-1 text-sm font-semibold ${TONE[result.decision]}`}>{WORD[result.decision]}</span>
            <span className="text-sm text-muted">risk {result.risk}/100</span>
            <span className="text-sm text-muted">· decided in {result.latencyMs} ms</span>
          </div>
          <ul className="mt-2 space-y-1 text-sm">
            {result.reasons.map((r, i) => (
              <li key={i}>{r.message}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
