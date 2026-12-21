import { getTranslations, setRequestLocale } from "next-intl/server";
import { terms } from "@/content/legal";
import { pageMetadata } from "@/lib/seo";
import { LegalDoc } from "../legal-doc";

const UPDATED = { mk: "Последна измена", sq: "Ndryshimi i fundit", en: "Last updated" } as const;

export async function generateMetadata({ params }: PageProps<"/[locale]/terms">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({ locale, path: "/terms", title: t("termsTitle") });
}

export default async function TermsPage({ params }: PageProps<"/[locale]/terms">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("meta");
  const l = locale as keyof typeof terms;
  return <LegalDoc title={t("termsTitle")} doc={terms[l]} updatedLabel={UPDATED[l]} />;
}
