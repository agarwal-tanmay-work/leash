import type { AgentAction, PastDecision } from "./types";

/**
 * Small, pure helpers the engine combines: action fingerprints for loop
 * detection, and similarity to past human decisions for learned approvals.
 */

/** Stable fingerprint of a call: tool name plus arguments with sorted keys. */
export function fingerprint(action: AgentAction): string {
  const keys = Object.keys(action.args).sort();
  return `${action.tool}(${keys.map((k) => `${k}=${JSON.stringify(action.args[k])}`).join(",")})`;
}

/**
 * How many times this exact call would now have been made in a row,
 * counting the new one. Agents stuck in a loop retry the same call with the
 * same arguments; a healthy agent changes something between attempts.
 */
export function consecutiveRepeats(history: AgentAction[], next: AgentAction): number {
  const target = fingerprint(next);
  let count = 1;
  for (let i = history.length - 1; i >= 0; i--) {
    if (fingerprint(history[i]) !== target) break;
    count++;
  }
  return count;
}

/** Extracts the email domain from an address like "Ana <ana@acme.com>". */
export function domainOf(address: unknown): string | null {
  if (typeof address !== "string") return null;
  const m = address.toLowerCase().match(/@([a-z0-9.-]+\.[a-z]{2,})/);
  return m ? m[1] : null;
}

/** Amount argument in paise, if the action carries one. */
export function amountOf(action: AgentAction): number | null {
  const v = action.args.amountPaise ?? action.args.amount_paise;
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/**
 * Two calls are "similar" when they use the same tool, share their
 * non-amount arguments' shape (same reason / same recipient domain), and any
 * amounts are within 2x of each other. This is deliberately conservative: a
 * ₹3,000 approval never teaches Leash to approve ₹45,000.
 */
export function isSimilar(a: AgentAction, b: PastDecision): boolean {
  if (a.tool !== b.tool) return false;
  const amountA = amountOf(a);
  const amountB = amountOf({ tool: b.tool, args: b.args });
  if (amountA !== null || amountB !== null) {
    if (amountA === null || amountB === null) return false;
    const ratio = Math.max(amountA, amountB) / Math.max(1, Math.min(amountA, amountB));
    if (ratio > 2) return false;
  }
  if (a.args.reason !== undefined && a.args.reason !== b.args.reason) return false;
  const da = domainOf(a.args.to);
  const db = domainOf(b.args.to);
  if (da !== db) return false;
  return true;
}

/** Minimum similar approvals, with zero similar denials, before auto-approving. */
export const LEARN_MIN_APPROVALS = 3;

export function learnedApproval(action: AgentAction, memory: PastDecision[]): { approve: boolean; approvals: number } {
  const similar = memory.filter((m) => isSimilar(action, m));
  const approvals = similar.filter((m) => m.approved).length;
  const denials = similar.length - approvals;
  return { approve: denials === 0 && approvals >= LEARN_MIN_APPROVALS, approvals };
}
