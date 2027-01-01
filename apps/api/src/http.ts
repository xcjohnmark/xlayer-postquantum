import * as v from "valibot";

const MAX_BODY = 20_000;

/** An answer of "no", in words the wallet can show. */
export class Refused extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

export async function body<S extends v.GenericSchema>(schema: S, request: Request): Promise<v.InferOutput<S>> {
  const text = await request.text();
  if (text.length > MAX_BODY) throw new Refused("TOO_LARGE", "That request is too large.", 413);
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Refused("BAD_REQUEST", "That request couldn't be read.");
  }
  const parsed = v.safeParse(schema, json);
  if (!parsed.success) throw new Refused("BAD_REQUEST", "That request couldn't be read.");
  return parsed.output;
}
