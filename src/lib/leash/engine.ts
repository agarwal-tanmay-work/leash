import { describeRule } from "./policy";
import { amountOf, consecutiveRepeats, domainOf, learnedApproval } from "./signals";
import type { AgentAction, Decision, Reason, SessionContext, Verdict } from "./types";

/**
 * The decision function at the heart of Leash.
 *
 * `evaluate` is pure: same action + same context in, same verdict out, with
 * no I/O and no server memory. Checks run cheapest-first and the strictest
 * outcome wins (block > review > allow). A held action can then be cleared by
 * learned approvals, but never a blocked one.
 */

const RANK: Record<Decision, number> = { allow: 0, review: 1, block: 2 };

/** Tools that move data or money out of the system. Tainted sessions are held on these. */
const OUTBOUND = new Set(["send_email", "forward_email", "reply_email", "issue_refund", "send_payment", "upload_file", "http_post"]);

export function evaluate(action: AgentAction, ctx: SessionContext): Verdict {
  const reasons: Reason[] = [];
  let decision = "allow" as Decision;
  let risk = 5;
  let killSession = false;

  const raise = (to: Decision, r: Reason, riskFloor: number) => {
    reasons.push(r);
    if (RANK[to] > RANK[decision]) decision = to;
    risk = Math.max(risk, riskFloor);
  };

  // 1. Runaway loops and budget: these stop the whole agent, not just the call.
  for (const rule of ctx.policy.rules) {
    if (rule.kind === "loop") {
      const repeats = consecutiveRepeats(ctx.history, action);
      if (repeats >= rule.maxRepeats) {
        killSession = true;
        raise("block", { code: "loop", ruleId: rule.id, message: `Same call ${repeats}× in a row. The agent is stuck, so it was stopped.` }, 90);
      }
    }
    if (rule.kind === "budget") {
      const after = ctx.spentPaise + (action.costPaise ?? 0);
      if (after > rule.maxPaise) {
        killSession = true;
        raise("block", { code: "budget", ruleId: rule.id, message: `This step would take spend to ₹${(after / 100).toFixed(2)}, over the ₹${(rule.maxPaise / 100).toFixed(0)} cap.` }, 80);
      }
    }
  }

  // 2. The written rules.
  for (const rule of ctx.policy.rules) {
    if (!("tools" in rule) || !rule.tools.includes(action.tool)) continue;
    const label = describeRule(rule);
    switch (rule.kind) {
      case "domain-allowlist": {
        const domain = domainOf(action.args.to);
        if (domain && !rule.domains.includes(domain)) {
          raise("block", { code: "rule", ruleId: rule.id, message: `@${domain} is not allowed (${label}).` }, 92);
        }
        break;
      }
      case "amount-block": {
        const amount = amountOf(action);
        if (amount !== null && amount > rule.overPaise) {
          raise("block", { code: "rule", ruleId: rule.id, message: `Amount is over the hard limit (${label}).` }, 88);
        }
        break;
      }
      case "amount-review": {
        const amount = amountOf(action);
        if (amount !== null && amount > rule.overPaise) {
          raise("review", { code: "rule", ruleId: rule.id, message: `Needs a human (${label}).` }, 55);
        }
        break;
      }
      case "deny-pattern": {
        const haystack = JSON.stringify(action.args).toLowerCase();
        if (haystack.includes(rule.pattern.toLowerCase())) {
          raise("block", { code: "rule", ruleId: rule.id, message: `Contains "${rule.pattern}" (${label}).` }, 95);
        }
        break;
      }
    }
  }

  // 3. Taint: after reading an injection attempt, anything outbound needs a human.
  if (ctx.tainted && OUTBOUND.has(action.tool)) {
    raise("review", { code: "taint", message: "The agent read a suspected prompt injection earlier in this task, so outbound actions are held." }, 70);
  }

  // 4. Learned approvals can clear a hold, never a block, and never a tainted session.
  let autoApproved = false;
  if (decision === "review" && !ctx.tainted) {
    const learned = learnedApproval(action, ctx.memory);
    if (learned.approve) {
      autoApproved = true;
      decision = "allow";
      risk = Math.min(risk, 30);
      reasons.push({ code: "learned", message: `Auto-approved: you approved ${learned.approvals} similar actions before and denied none.` });
    }
  }

  if (reasons.length === 0) reasons.push({ code: "ok", message: "Within every rule." });
  return { decision, risk, reasons, autoApproved, killSession };
}
