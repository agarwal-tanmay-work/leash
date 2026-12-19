import { badRequest, json, preflight, readJson } from "@/lib/http";
import { evaluate } from "@/lib/leash";
import { parseAction, parseContext } from "@/lib/leash/context";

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

  const action = parseAction(body.action);
  if (typeof action === "string") return badRequest(action);
  const context = parseContext(body.context);
  if (typeof context === "string") return badRequest(context);

  const verdict = evaluate(action, context);
  return json({ ...verdict, latencyMs: Number((performance.now() - started).toFixed(3)) });
}

export const OPTIONS = preflight;
