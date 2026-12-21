import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/misc";

export async function PaymentStatusBadge({ status }: { status: string }) {
  const t = await getTranslations("app.account");
  const tone = ({ paid: "go", pending: "signal", failed: "stop", cancelled: "neutral", refunded: "sign" } as const)[status as "paid"] ?? "neutral";
  return <Badge tone={tone}>{t(`status_${status}` as "status_paid")}</Badge>;
}
