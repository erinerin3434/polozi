import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { RegisterForm } from "@/components/auth/forms";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/register">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({ locale, path: "/register", title: t("registerTitle"), description: t("homeDescription") });
}

export default async function RegisterPage({ params }: PageProps<"/[locale]/register">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("auth");
  return (
    <div className="animate-rise">
      <h1 className="text-3xl font-semibold">{t("registerTitle")}</h1>
      <p className="mt-2 text-ink-2">{t("registerLead")}</p>
      <div className="mt-8"><RegisterForm /></div>
      <p className="mt-8 text-center text-sm text-muted">{t("haveAccount")} <Link href="/login" className="font-medium text-sign hover:underline">{t("loginCta")}</Link></p>
    </div>
  );
}
