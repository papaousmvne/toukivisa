/**
 * What one connection cannot change: the whole IPv4 address, or the first
 * 64 bits of an IPv6 one. The rest of an IPv6 address is free to vary.
 * Used for one minute by Cloudflare, never stored nor logged by us.
 */
export function senderOf(request: Request): string {
  const address = request.headers.get("CF-Connecting-IP") ?? "unknown";
  if (!address.includes(":")) return address;

  // "::" stands for the groups of zeros that are missing.
  const [start = "", end] = address.split("::");
  const groups = start.split(":");
  if (end !== undefined) {
    const missing = 8 - groups.length - end.split(":").length;
    groups.push(...Array<string>(Math.max(missing, 0)).fill("0"));
    groups.push(...end.split(":"));
  }
  return groups.slice(0, 4).join(":");
}
