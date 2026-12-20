import QryptSelector from "@/components/qrypt-selector";
import { getPublicQryptConfig } from "@/lib/qrypt";
import { parseItemCount } from "@/lib/selection";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const qrypt = getPublicQryptConfig();
  let itemCount = "495";
  try {
    itemCount = parseItemCount(process.env.QRYPT_ITEM_COUNT ?? "495").toString();
  } catch {
    // The request endpoint reports invalid configuration without selecting a
    // number. The standard range remains visible on the idle artifact.
  }

  return (
    <QryptSelector
      itemCount={itemCount}
      interfaceKind={qrypt.interface}
      interfaceLabel={qrypt.interfaceLabel}
    />
  );
}
