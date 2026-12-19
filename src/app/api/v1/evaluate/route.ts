import { badRequest, json, preflight, readJson } from "@/lib/http";
import { compilePolicy, evaluate, type AgentAction, type SessionContext } from "@/lib/leash";

/**
 * POST /api/v1/evaluate
 *
 * Body: { action, context } where context may carry either a compiled
 * `policy` or plain-English `policyText`. Returns a verdict.
 * Stateless: no database, no session store, so any instance can answer.
 */
export async function POST(req: Request) {
  const started = performance.now();
  const body = await readJson(req);
  if (!body) return badRequest("Body must be JSON.");

  const action = body.action as AgentAction | undefined;
  if (!action || typeof action.tool !== "string" || typeof action.args !== "object" || action.args === null) {
    return badRequest("`action` needs a `tool` string and an `args` object.");
  }

  const raw = (body.context ?? {}) as Partial<SessionContext> & { policyText?: string };
  const policy = raw.policy ?? compilePolicy(typeof raw.policyText === "string" ? raw.policyText : "");
  const context: SessionContext = {
    policy,
    history: Array.isArray(raw.history) ? raw.history : [],
    spentPaise: typeof raw.spentPaise === "number" ? raw.spentPaise : 0,
    tainted: raw.tainted === true,
    memory: Array.isArray(raw.memory) ? raw.memory : [],
  };

  const verdict = evaluate(action, context);
  return json({ ...verdict, latencyMs: Number((performance.now() - started).toFixed(3)) });
}

export const OPTIONS = preflight;
