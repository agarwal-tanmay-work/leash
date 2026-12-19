import { badRequest, json, preflight, readJson } from "@/lib/http";
import { compilePolicy, describeRule } from "@/lib/leash";

/**
 * POST /api/v1/compile
 *
 * Body: { text }. Turns plain-English rules into a compiled policy that can
 * be cached by the SDK and sent with every evaluate call.
 */
export async function POST(req: Request) {
  const body = await readJson(req);
  if (!body || typeof body.text !== "string") return badRequest("`text` must be a string.");
  const policy = compilePolicy(body.text);
  return json({ ...policy, summary: policy.rules.map(describeRule) });
}

export const OPTIONS = preflight;
