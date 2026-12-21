import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ForgotForm } from "@/components/auth/forms";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/forgot-password">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth" });
  return pageMetadata({ locale, path: "/forgot-password", title: t("forgotTitle"), index: false });
}

export default async function ForgotPage({ params }: PageProps<"/[locale]/forgot-password">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("auth");
  return (
    <div className="animate-rise">
      <h1 className="text-3xl font-semibold">{t("forgotTitle")}</h1>
      <p className="mt-2 text-ink-2">{t("forgotLead")}</p>
      <div className="mt-8"><ForgotForm /></div>
      <p className="mt-8 text-center text-sm"><Link href="/login" className="font-medium text-sign hover:underline">{t("loginCta")}</Link></p>
    </div>
  );
}
