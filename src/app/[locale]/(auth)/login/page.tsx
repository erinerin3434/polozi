import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { LoginForm } from "@/components/auth/forms";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/login">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({ locale, path: "/login", title: t("loginTitle"), index: false });
}

export default async function LoginPage({ params, searchParams }: PageProps<"/[locale]/login">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const t = await getTranslations("auth");
  return (
    <div className="animate-rise">
      <h1 className="text-3xl font-semibold">{t("loginTitle")}</h1>
      <p className="mt-2 text-ink-2">{t("loginLead")}</p>
      <div className="mt-8"><LoginForm next={typeof sp.next === "string" ? sp.next : undefined} linkError={sp.error === "link"} /></div>
      <p className="mt-8 text-center text-sm text-muted">{t("noAccount")} <Link href="/register" className="font-medium text-sign hover:underline">{t("registerCta")}</Link></p>
    </div>
  );
}
