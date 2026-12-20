import { db } from "@/db";
import { selections } from "@/db/schema";
import type { SelectionRecordDTO, SelectErrorDTO } from "@/lib/api-types";
import { asPublicError, createQryptProvider } from "@/lib/qrypt";
import { parseItemCount, selectUniform } from "@/lib/selection";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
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
        // A valid provider result remains valid even if its optional local audit
        // record cannot be written. The response states this explicitly.
        console.error("The selection succeeded, but its optional audit record could not be saved.");
      }
    }

    return Response.json(record, {
      status: 200,
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    const publicError = asPublicError(error);
    const body: SelectErrorDTO = { error: publicError.message };
    return Response.json(body, {
      status: publicError.statusCode,
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  }
}
