/**
 * Core types for Leash.
 *
 * Everything the engine needs arrives in the request (an action plus its
 * context), so a decision never depends on server memory. That is what lets
 * the evaluate endpoint scale out horizontally with no shared state.
 */

/** A tool call an agent wants to make, caught before it runs. */
export interface AgentAction {
  /** Tool name, e.g. "send_email", "issue_refund", "run_sql". */
  tool: string;
  /** Arguments the agent passed to the tool. */
  args: Record<string, unknown>;
  /** Estimated cost of this step in paise (model tokens + tool fees). */
  costPaise?: number;
}

/** Text the agent read from the outside world (an email, a web page, a file). */
export interface AgentObservation {
  source: string;
  text: string;
}

export type Decision = "allow" | "review" | "block";

/** One compiled rule. Produced from plain English by `compilePolicy`. */
export type Rule =
  | { id: string; kind: "domain-allowlist"; tools: string[]; domains: string[]; source: string }
  | { id: string; kind: "amount-review"; tools: string[]; overPaise: number; source: string }
  | { id: string; kind: "amount-block"; tools: string[]; overPaise: number; source: string }
  | { id: string; kind: "deny-pattern"; tools: string[]; pattern: string; source: string }
  | { id: string; kind: "budget"; maxPaise: number; source: string }
  | { id: string; kind: "loop"; maxRepeats: number; source: string };

export interface Policy {
  rules: Rule[];
  /** Lines the compiler could not understand, returned so the UI can flag them. */
  unparsed: string[];
}

/** A past human decision on a held action. Used to learn what to auto-approve. */
export interface PastDecision {
  tool: string;
  args: Record<string, unknown>;
  approved: boolean;
}

/** Everything about the session so far. Sent by the SDK with each check. */
export interface SessionContext {
  policy: Policy;
  /** Actions already allowed in this session, oldest first. */
  history: AgentAction[];
  /** Total spend so far in this session, in paise. */
  spentPaise: number;
  /** True once the agent has read untrusted text that contained an injection attempt. */
  tainted: boolean;
  /** Past human approvals and denials for this agent. */
  memory: PastDecision[];
}

export interface Reason {
  code:
    | "rule"
    | "injection"
    | "taint"
    | "loop"
    | "budget"
    | "learned"
    | "ok";
  message: string;
  ruleId?: string;
}

export interface Verdict {
  decision: Decision;
  /** 0 (harmless) to 100 (certainly harmful). */
  risk: number;
  reasons: Reason[];
  /** True when a held action was approved automatically from past decisions. */
  autoApproved: boolean;
  /** The agent should be stopped entirely, not just this one call. */
  killSession: boolean;
}

export interface InjectionFinding {
  score: number;
  matches: string[];
}
