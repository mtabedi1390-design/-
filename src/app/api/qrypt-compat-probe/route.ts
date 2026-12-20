import { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function decodedBase64Length(value: string): number | null {
  if (
    value.length === 0 ||
    value.length % 4 !== 0 ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)
  ) return null;
  const padding = value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0;
  return (value.length / 4) * 3 - padding;
}

export async function GET(request: NextRequest) {
  const expected = process.env.QRYPT_COMPAT_PROBE_SECRET;
  const supplied = request.nextUrl.searchParams.get("key");
  if (!expected || supplied !== expected) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const legacyToken = process.env.QRYPT_EAAS_TOKEN?.trim();
  if (!legacyToken) {
    return Response.json({ configured: false, reason: "QRYPT_EAAS_TOKEN is not configured in this Preview environment." });
  }

  let upstream: Response;
  try {
    upstream = await fetch("https://eaas-aws.qrypt.com/api/v1/entropy", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-API-Key": legacyToken,
      },
      body: JSON.stringify({ block_size: 32, block_count: 1 }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    return Response.json({ configured: true, transportError: true, detail: "The upstream request failed or timed out." });
  }

  const payload: unknown = await upstream.json().catch(() => null);
  const object = typeof payload === "object" && payload !== null
    ? payload as Record<string, unknown>
    : null;
  const entropy = object && Array.isArray(object.entropy) ? object.entropy : null;
  const blockLengths = entropy?.map((item) =>
    typeof item === "string" ? decodedBase64Length(item) : null
  ) ?? [];

  return Response.json({
    configured: true,
    upstreamStatus: upstream.status,
    upstreamOk: upstream.ok,
    contentType: upstream.headers.get("content-type"),
    responseKeys: object ? Object.keys(object).sort() : [],
    entropyBlockCount: entropy?.length ?? 0,
    decodedBlockLengths: blockLengths,
    schemaValid: upstream.ok && entropy?.length === 1 && blockLengths[0] === 32,
    credentialValueExposed: false,
    entropyBytesExposed: false,
  }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}
