import { compilePolicy } from "./policy";
import type { AgentAction, SessionContext } from "./types";

/**
 * Validates untrusted request input and turns it into a SessionContext.
 * Caps sizes so one oversized request can't tie up an instance: only the
 * most recent history matters for loop detection, and memory is bounded.
 */

export const LIMITS = {
  maxHistory: 200,
  maxMemory: 1000,
  maxPolicyChars: 5000,
  maxBatch: 100,
} as const;

export function parseAction(raw: unknown): AgentAction | string {
  const a = raw as Partial<AgentAction> | null;
  if (!a || typeof a !== "object") return "`action` must be an object.";
  if (typeof a.tool !== "string" || !a.tool.trim()) return "`action.tool` must be a non-empty string.";
  if (!a.args || typeof a.args !== "object" || Array.isArray(a.args)) return "`action.args` must be an object.";
  if (a.costPaise !== undefined && (typeof a.costPaise !== "number" || a.costPaise < 0)) return "`action.costPaise` must be a positive number.";
  return { tool: a.tool, args: a.args, costPaise: a.costPaise };
}

export function parseContext(raw: unknown): SessionContext | string {
  const c = (raw ?? {}) as Partial<SessionContext> & { policyText?: unknown };
  if (typeof c !== "object") return "`context` must be an object.";
  if (typeof c.policyText === "string" && c.policyText.length > LIMITS.maxPolicyChars) {
    return `\`policyText\` is longer than ${LIMITS.maxPolicyChars} characters.`;
  }
  const policy =
    c.policy && Array.isArray(c.policy.rules) ? c.policy : compilePolicy(typeof c.policyText === "string" ? c.policyText : "");
  return {
    policy,
    history: Array.isArray(c.history) ? c.history.slice(-LIMITS.maxHistory) : [],
    spentPaise: typeof c.spentPaise === "number" && c.spentPaise >= 0 ? c.spentPaise : 0,
    tainted: c.tainted === true,
    memory: Array.isArray(c.memory) ? c.memory.slice(-LIMITS.maxMemory) : [],
  };
}
