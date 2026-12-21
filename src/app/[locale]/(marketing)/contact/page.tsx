import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHero } from "@/components/marketing/page-hero";
import { ContactForm } from "@/components/marketing/contact-form";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/contact">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({ locale, path: "/contact", title: t("contactTitle"), description: t("contactDescription") });
}

export default async function ContactPage({ params }: PageProps<"/[locale]/contact">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("contact");
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  return (
    <>
      <PageHero title={t("title")} lead={t("lead")} />
      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-14 lg:grid-cols-[2fr_1fr]">
        <div className="relative rounded-md border border-line bg-surface p-6 sm:p-8"><ContactForm /></div>
        {email ? (
          <aside className="text-ink-2">
            <p className="eyebrow">Email</p>
            <a href={`mailto:${email}`} className="mt-2 block text-lg font-medium text-ink hover:underline">{email}</a>
          </aside>
        ) : null}
      </div>
    </>
  );
}
