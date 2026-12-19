import { badRequest, json, preflight, readJson } from "@/lib/http";
import { evaluate } from "@/lib/leash";
import { LIMITS, parseAction, parseContext } from "@/lib/leash/context";

/**
 * POST /api/v1/evaluate/batch
 *
 * Body: { context, actions: [...] }. Checks up to 100 independent actions
 * against one shared context in a single request, for agents that plan
 * several tool calls at once or for re-checking a backlog after a policy
 * change. Each action is judged on its own; they do not affect each other.
 */
export async function POST(req: Request) {
  const started = performance.now();
  const body = await readJson(req);
  if (!body) return badRequest("Body must be JSON.");
  if (!Array.isArray(body.actions) || body.actions.length === 0) return badRequest("`actions` must be a non-empty array.");
  if (body.actions.length > LIMITS.maxBatch) return badRequest(`At most ${LIMITS.maxBatch} actions per batch.`);

  const context = parseContext(body.context);
  if (typeof context === "string") return badRequest(context);

  const results = body.actions.map((raw, index) => {
    const action = parseAction(raw);
    return typeof action === "string" ? { index, error: action } : { index, ...evaluate(action, context) };
  });

  return json({ results, latencyMs: Number((performance.now() - started).toFixed(3)) });
}

export const OPTIONS = preflight;
