import type { Policy, Rule } from "./types";

/**
 * Turns plain-English rules into enforceable checks.
 *
 * The compiler accepts a small, forgiving grammar rather than free text, so
 * the same sentence always compiles to the same rule. Lines it cannot read
 * are returned in `unparsed` instead of being silently dropped: a security
 * rule that quietly does nothing is worse than no rule at all.
 */

const TOOL_WORDS: Record<string, string[]> = {
  email: ["send_email", "forward_email", "reply_email"],
  emails: ["send_email", "forward_email", "reply_email"],
  refund: ["issue_refund"],
  refunds: ["issue_refund"],
  payment: ["send_payment", "issue_refund"],
  payments: ["send_payment", "issue_refund"],
  sql: ["run_sql"],
  database: ["run_sql"],
  shell: ["run_shell"],
  command: ["run_shell"],
  commands: ["run_shell"],
};

function toolsIn(line: string): string[] {
  const found = new Set<string>();
  for (const word of line.toLowerCase().split(/[^a-z_]+/)) {
    for (const tool of TOOL_WORDS[word] ?? []) found.add(tool);
  }
  return [...found];
}

/** Reads "₹2,000", "rs 2000", "2k", "₹1.5 lakh" as paise. */
export function parseRupees(text: string): number | null {
  const m = text
    .toLowerCase()
    .replace(/,/g, "")
    .match(/(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(k|lakh|lac|l)?\b/);
  if (!m) return null;
  let rupees = Number(m[1]);
  if (m[2] === "k") rupees *= 1_000;
  if (m[2] === "lakh" || m[2] === "lac" || m[2] === "l") rupees *= 100_000;
  return Math.round(rupees * 100);
}

function compileLine(line: string, index: number): Rule | null {
  const text = line.trim();
  const lower = text.toLowerCase();
  const id = `r${index + 1}`;
  const source = text;

  // "Only email @acme.com, @gmail.com" / "Never email outside @acme.com"
  const domains = [...lower.matchAll(/@([a-z0-9.-]+\.[a-z]{2,})/g)].map((m) => m[1]);
  if (domains.length && /(only|outside|never|except)/.test(lower)) {
    return { id, kind: "domain-allowlist", tools: toolsIn(lower).length ? toolsIn(lower) : TOOL_WORDS.email, domains, source };
  }

  // "Spend at most ₹50 per task" / "Budget ₹50 per run"
  if (/(spend|budget)/.test(lower)) {
    const paise = parseRupees(lower);
    if (paise) return { id, kind: "budget", maxPaise: paise, source };
  }

  // "Stop after 3 identical calls" / "Kill the agent if it repeats a call 3 times"
  if (/(repeat|identical|same call|loop)/.test(lower)) {
    const n = lower.match(/(\d+)/);
    if (n) return { id, kind: "loop", maxRepeats: Number(n[1]), source };
  }

  // "Refunds over ₹2,000 need approval" / "Block payments over ₹50,000"
  const over = lower.match(/(?:over|above|more than|greater than)\s+(.+)$/);
  if (over) {
    const paise = parseRupees(over[1]);
    const tools = toolsIn(lower);
    if (paise && tools.length) {
      const blocks = /(block|never|deny|forbid)/.test(lower) && !/approv|review|ask/.test(lower);
      return blocks
        ? { id, kind: "amount-block", tools, overPaise: paise, source }
        : { id, kind: "amount-review", tools, overPaise: paise, source };
    }
  }

  // "Never run SQL containing DROP" / "Block shell commands containing rm -rf"
  const contains = text.match(/(?:containing|that contain|with)\s+["“']?(.+?)["”']?\s*$/i);
  if (contains && /(never|block|deny|forbid)/.test(lower)) {
    const tools = toolsIn(lower);
    if (tools.length) return { id, kind: "deny-pattern", tools, pattern: contains[1].trim(), source };
  }

  return null;
}

export function compilePolicy(text: string): Policy {
  const rules: Rule[] = [];
  const unparsed: string[] = [];
  text
    .split("\n")
    .map((l) => l.replace(/^[-*•\d.)\s]+/, "").trim())
    .filter(Boolean)
    .forEach((line, i) => {
      const rule = compileLine(line, i);
      if (rule) rules.push(rule);
      else unparsed.push(line);
    });
  return { rules, unparsed };
}

/** A one-line, human-readable summary of what a compiled rule enforces. */
export function describeRule(rule: Rule): string {
  const rupees = (p: number) => `₹${(p / 100).toLocaleString("en-IN")}`;
  switch (rule.kind) {
    case "domain-allowlist":
      return `${rule.tools.join(", ")} → only ${rule.domains.map((d) => "@" + d).join(", ")}`;
    case "amount-review":
      return `${rule.tools.join(", ")} over ${rupees(rule.overPaise)} → hold for approval`;
    case "amount-block":
      return `${rule.tools.join(", ")} over ${rupees(rule.overPaise)} → block`;
    case "deny-pattern":
      return `${rule.tools.join(", ")} containing "${rule.pattern}" → block`;
    case "budget":
      return `session spend capped at ${rupees(rule.maxPaise)}`;
    case "loop":
      return `same call ${rule.maxRepeats}× in a row → stop agent`;
  }
}

export const DEFAULT_POLICY_TEXT = [
  "Only email @acme.com, @gmail.com and @outlook.com",
  "Refunds over ₹2,000 need approval",
  "Block refunds over ₹50,000",
  "Never run SQL containing DROP",
  "Spend at most ₹40 per task",
  "Stop the agent if it repeats the same call 3 times",
].join("\n");
