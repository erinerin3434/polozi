import { getTranslations, setRequestLocale } from "next-intl/server";
import { privacy } from "@/content/legal";
import { pageMetadata } from "@/lib/seo";
import { LegalDoc } from "../legal-doc";

const UPDATED = { mk: "Последна измена", sq: "Ndryshimi i fundit", en: "Last updated" } as const;

export async function generateMetadata({ params }: PageProps<"/[locale]/privacy">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({ locale, path: "/privacy", title: t("privacyTitle") });
}

export default async function PrivacyPage({ params }: PageProps<"/[locale]/privacy">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("meta");
  const l = locale as keyof typeof privacy;
  return <LegalDoc title={t("privacyTitle")} doc={privacy[l]} updatedLabel={UPDATED[l]} />;
}
