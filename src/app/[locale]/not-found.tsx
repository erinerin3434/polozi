import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Sign } from "@/components/brand/signs";

export default async function NotFound() {
  const t = await getTranslations("app.errors");
  return (
    <main id="main" className="grid min-h-dvh place-items-center px-5">
      <div className="text-center">
        <Sign sign="no-entry" className="mx-auto size-20" aria-hidden />
        <h1 className="mt-6 text-3xl font-semibold">{t("notFoundTitle")}</h1>
        <p className="mt-2 text-ink-2">{t("notFoundBody")}</p>
        <Button asChild className="mt-8"><Link href="/">{t("home")}</Link></Button>
      </div>
    </main>
  );
}
