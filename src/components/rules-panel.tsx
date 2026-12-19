import { describeRule } from "@/lib/leash/policy";
import type { Policy } from "@/lib/leash/types";
import { Playground } from "./playground";
import { ScanBox } from "./scan-box";

interface Props {
  text: string;
  policy: Policy;
  onChange: (text: string) => void;
}

const SNIPPET = `import { LeashClient } from "./leash-client";

const leash = new LeashClient({
  endpoint: "https://leashagents.vercel.app",
  policyText: "Refunds over ₹2,000 need approval",
});

// Wrap a tool once. Every call is now checked first.
const refund = leash.guard("issue_refund", stripeRefund);
await refund({ orderId: 4471, amountPaise: 149900 });`;

export function RulesPanel({ text, policy, onChange }: Props) {
  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-3xl bg-white p-6 shadow-[0_8px_24px_-12px_rgba(22,21,43,0.12)]">
        <h2 className="text-lg font-semibold">Rules, in plain English</h2>
        <p className="mt-1 text-sm text-muted">One rule per line. Leash turns each line into a check that runs before every action.</p>
        <textarea
          value={text}
          onChange={(e) => onChange(e.target.value)}
          rows={7}
          spellCheck={false}
          className="mt-4 w-full resize-none rounded-2xl bg-paper p-4 text-[15px] leading-7 outline-none focus:ring-2 focus:ring-flag/30"
        />
      </section>

      <section className="rounded-3xl bg-white p-6 shadow-[0_8px_24px_-12px_rgba(22,21,43,0.12)]">
        <h2 className="text-lg font-semibold">What Leash enforces</h2>
        <ul className="mt-3 space-y-2">
          {policy.rules.map((rule) => (
            <li key={rule.id} className="flex items-start gap-3 text-sm">
              <span className="mt-0.5 rounded-full bg-allow-soft px-2 py-0.5 font-mono text-xs text-allow">{rule.id}</span>
              <span className="font-mono text-[13px]">{describeRule(rule)}</span>
            </li>
          ))}
          {policy.unparsed.map((line) => (
            <li key={line} className="flex items-start gap-3 text-sm">
              <span className="mt-0.5 rounded-full bg-block-soft px-2 py-0.5 font-mono text-xs text-block">?</span>
              <span className="text-muted">Not understood, so not enforced: “{line}”</span>
            </li>
          ))}
        </ul>
      </section>

      <Playground policy={policy} />

      <ScanBox />

      <section className="rounded-3xl bg-ink p-6 text-white">
        <h2 className="text-lg font-semibold">Add it to any agent</h2>
        <p className="mt-1 text-sm text-white/60">Three lines in your agent. Works with any framework, because Leash only sees tool calls.</p>
        <pre className="mt-4 overflow-x-auto rounded-2xl bg-white/5 p-4 font-mono text-[12.5px] leading-6 text-white/90">{SNIPPET}</pre>
      </section>
    </div>
  );
}
