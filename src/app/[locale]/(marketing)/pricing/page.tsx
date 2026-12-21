import { getTranslations, setRequestLocale } from "next-intl/server";
import { ShieldCheck } from "lucide-react";
import { PageHero } from "@/components/marketing/page-hero";
import { PricingPlans } from "@/components/marketing/pricing-plans";
import { FaqList } from "@/components/marketing/faq-list";
import { getPublicPricing } from "@/lib/data/public-settings";
import { pageMetadata } from "@/lib/seo";
import { SITE_URL } from "@/lib/env";

export const revalidate = 300;

export async function generateMetadata({ params }: PageProps<"/[locale]/pricing">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const { priceMkd } = await getPublicPricing();
  return pageMetadata({ locale, path: "/pricing", title: t("pricingTitle"), description: t("pricingDescription", { price: priceMkd }) });
}

export default async function PricingPage({ params }: PageProps<"/[locale]/pricing">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("pricing");
  const { freeDailyLimit, priceMkd, premiumDays } = await getPublicPricing();
  const jsonLd = {
    "@context": "https://schema.org", "@type": "Product", name: "Polozi.mk Premium",
    description: t("premiumCaption", { days: premiumDays }),
    offers: { "@type": "Offer", price: priceMkd, priceCurrency: "MKD", availability: "https://schema.org/InStock", url: `${SITE_URL}/pricing` },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHero title={t("title")} lead={t("lead")} />
      <div className="mx-auto max-w-4xl px-5 py-14">
        <PricingPlans limit={freeDailyLimit} price={priceMkd} days={premiumDays} />
        <p className="mt-6 flex items-start gap-2 text-sm text-muted"><ShieldCheck className="mt-0.5 size-4 shrink-0" />{t("paymentNote")}</p>
        <div className="mt-16"><FaqList ids={[3, 4, 1]} /></div>
      </div>
    </>
  );
}
