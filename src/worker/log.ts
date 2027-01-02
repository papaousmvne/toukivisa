/** Never the message of a visitor, nor their address. */
export function logFailure(route: string, error: unknown): void {
  const reason = error instanceof Error ? error.message : "unknown";
  console.error(JSON.stringify({ route, reason }));
}
