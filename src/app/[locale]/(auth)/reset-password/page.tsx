import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ResetForm } from "@/components/auth/forms";
import { Notice } from "@/components/ui/misc";
import { getUser } from "@/lib/data/session";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/reset-password">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth" });
  return pageMetadata({ locale, path: "/reset-password", title: t("resetTitle"), index: false });
}

export default async function ResetPage({ params }: PageProps<"/[locale]/reset-password">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("auth");
  const user = await getUser();
  return (
    <div className="animate-rise">
      <h1 className="text-3xl font-semibold">{t("resetTitle")}</h1>
      <div className="mt-8">
        {user ? <ResetForm /> : (
          <div className="space-y-4">
            <Notice tone="stop">{t("errLinkInvalid")}</Notice>
            <Link href="/forgot-password" className="text-sm font-medium text-sign hover:underline">{t("forgotCta")}</Link>
          </div>
        )}
      </div>
    </div>
  );
}
