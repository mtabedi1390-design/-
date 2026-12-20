/**
 * Reject cross-site form requests and require the application-specific action
 * header. This is a CSRF guard for the public entropy-consuming endpoint.
 */
export function validateSelectionRequest(headers: Headers): string | null {
  if (headers.get("x-hafez-action") !== "select") {
    return "This selection request is not valid. Reload the page and try again.";
  }

  if (headers.get("sec-fetch-site") === "cross-site") {
    return "Cross-site selection requests are not accepted.";
  }

  const origin = headers.get("origin");
  const host = headers.get("host");
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (!host || originHost !== host.toLowerCase()) {
        return "Selection requests must originate from this application.";
      }
    } catch {
      return "The request origin is invalid.";
    }
  }

  return null;
}
