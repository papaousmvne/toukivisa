/** 2,000 characters, whatever the alphabet, and the token of Turnstile. */
const MAX_BODY_BYTES = 20_000;

/** Undefined when the body is not a small JSON document. */
export async function readJson(request: Request): Promise<unknown> {
  const type = request.headers.get("Content-Type") ?? "";
  const size = Number(request.headers.get("Content-Length") ?? Infinity);
  if (!type.startsWith("application/json") || !(size <= MAX_BODY_BYTES)) {
    return undefined;
  }
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}
