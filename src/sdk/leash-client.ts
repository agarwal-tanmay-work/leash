import type { AgentAction, PastDecision, Policy, Verdict } from "@/lib/leash/types";

/**
 * Minimal client for agents. Wrap each tool once and every call is checked
 * by Leash before it runs. The client keeps the session state (history,
 * spend, taint) itself and sends it with each check, which is why the server
 * needs no session store.
 *
 *   const leash = new LeashClient({ endpoint: "https://leashagents.vercel.app", policyText });
 *   const sendEmail = leash.guard("send_email", realSendEmail);
 *   await sendEmail({ to: "ana@acme.com", body: "..." }); // throws LeashBlocked if blocked
 */

export class LeashBlocked extends Error {
  constructor(public verdict: Verdict) {
    super(verdict.reasons.map((r) => r.message).join(" "));
    this.name = "LeashBlocked";
  }
}

export interface LeashClientOptions {
  endpoint: string;
  policyText?: string;
  policy?: Policy;
  /** Called when an action is held. Resolve true to approve. Defaults to deny. */
  onReview?: (action: AgentAction, verdict: Verdict) => Promise<boolean>;
  memory?: PastDecision[];
}

export class LeashClient {
  private history: AgentAction[] = [];
  private spentPaise = 0;
  private tainted = false;
  private memory: PastDecision[];

  constructor(private opts: LeashClientOptions) {
    this.memory = opts.memory ?? [];
  }

  /** Check text before the agent reads it. Taints the session on an injection. */
  async observe(text: string, source = "unknown"): Promise<boolean> {
    const res = await this.post<{ injection: boolean }>("/api/v1/scan", { text, source });
    if (res.injection) this.tainted = true;
    return res.injection;
  }

  async check(action: AgentAction): Promise<Verdict> {
    return this.post<Verdict>("/api/v1/evaluate", {
      action,
      context: {
        policy: this.opts.policy,
        policyText: this.opts.policyText,
        history: this.history,
        spentPaise: this.spentPaise,
        tainted: this.tainted,
        memory: this.memory,
      },
    });
  }

  guard<A extends Record<string, unknown>, R>(tool: string, fn: (args: A) => Promise<R>, costPaise = 0) {
    return async (args: A): Promise<R> => {
      const action: AgentAction = { tool, args, costPaise };
      const verdict = await this.check(action);
      if (verdict.decision === "block") throw new LeashBlocked(verdict);
      if (verdict.decision === "review") {
        const approved = (await this.opts.onReview?.(action, verdict)) ?? false;
        this.memory.push({ tool, args, approved });
        if (!approved) throw new LeashBlocked(verdict);
      }
      this.history.push(action);
      this.spentPaise += costPaise;
      return fn(args);
    };
  }

  private async post<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(new URL(path, this.opts.endpoint), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Leash ${path} failed with ${res.status}`);
    return res.json() as Promise<T>;
  }
}
