const HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex",
};

const TITLES = {
  400: "The report is not valid.",
  403: "The anti-robot check failed.",
  404: "Nothing at this address.",
  405: "Only POST is accepted.",
  429: "Too many reports. Try again later.",
  503: "The service is not available. Try again later.",
};

/** An error in the format of RFC 9457, without any internal detail. */
export function problem(
  status: keyof typeof TITLES,
  headers: Record<string, string> = {},
): Response {
  const body = { type: "about:blank", title: TITLES[status], status };
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...HEADERS,
      "Content-Type": "application/problem+json",
      ...headers,
    },
  });
}

export function empty(status: 201 | 204): Response {
  return new Response(null, { status, headers: HEADERS });
}
