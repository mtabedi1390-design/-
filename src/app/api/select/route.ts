import { db } from "@/db";
import { selections } from "@/db/schema";
import type { SelectionRecordDTO, SelectErrorDTO } from "@/lib/api-types";
import { asPublicError, createQryptProvider } from "@/lib/qrypt";
import { parseItemCount, selectUniform } from "@/lib/selection";
import { getClientRateLimitKey, consumeSelectionSlot } from "@/lib/rate-limit";
import { validateSelectionRequest } from "@/lib/request-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errorResponse(message: string, status: number, retryAfter?: number) {
  const headers = new Headers({ "Cache-Control": "no-store, max-age=0" });
  if (retryAfter !== undefined) headers.set("Retry-After", String(retryAfter));
  return Response.json({ error: message } satisfies SelectErrorDTO, { status, headers });
}

export async function POST(request: Request) {
  const invalidRequest = validateSelectionRequest(request.headers);
  if (invalidRequest) return errorResponse(invalidRequest, 403);

  const rateLimit = consumeSelectionSlot(getClientRateLimitKey(request.headers));
  if (!rateLimit.allowed) {
    return errorResponse(
      "Too many selection requests. Please wait before drawing another number.",
      429,
      rateLimit.retryAfterSeconds,
    );
  }

  try {
    const itemCount = parseItemCount(process.env.QRYPT_ITEM_COUNT ?? "495");
    const provider = createQryptProvider();
    const result = await selectUniform(provider, itemCount);

    const record: SelectionRecordDTO = {
      value: result.value.toString(),
      itemCount: result.itemCount.toString(),
      providerName: result.providerName,
      interfaceName: result.interfaceName,
      requestTimestamp: result.requestTimestamp,
      completedTimestamp: result.completedTimestamp,
      totalBytesReceived: result.totalBytesReceived,
      bytesConsumed: result.bytesConsumed,
      bytesDiscarded: result.bytesDiscarded,
      entropyBits: result.entropyBits,
      algorithm: result.algorithm,
      rejectionCount: result.rejectionCount,
      requestCount: result.requestCount,
      genuineProviderOutput: result.genuineProviderOutput,
      auditPersisted: false,
    };

    // Persistent audit storage is optional. A valid Qrypt selection remains
    // available when DATABASE_URL is not configured.
    if (db) {
      try {
        await db.insert(selections).values({
          selectedValue: record.value,
          itemCount: record.itemCount,
          providerName: record.providerName,
          interfaceName: record.interfaceName,
          requestedAt: new Date(record.requestTimestamp),
          completedAt: new Date(record.completedTimestamp),
          totalBytesReceived: record.totalBytesReceived,
          bytesConsumed: record.bytesConsumed,
          bytesDiscarded: record.bytesDiscarded,
          entropyBits: record.entropyBits,
          algorithm: record.algorithm,
          rejectionCount: record.rejectionCount,
          requestCount: record.requestCount,
          genuineProviderOutput: record.genuineProviderOutput,
        });
        record.auditPersisted = true;
      } catch {
        console.error("The selection succeeded, but its optional audit record could not be saved.");
      }
    }

    return Response.json(record, {
      status: 200,
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    const publicError = asPublicError(error);
    return errorResponse(publicError.message, publicError.statusCode);
  }
}
