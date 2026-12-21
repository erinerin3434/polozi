import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHero } from "@/components/marketing/page-hero";
import { Sign, type SignKey } from "@/components/brand/signs";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/about">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({ locale, path: "/about", title: t("aboutTitle"), description: t("aboutDescription") });
}

export default async function AboutPage({ params }: PageProps<"/[locale]/about">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("about");
  const principles: [SignKey, string, string][] = [
    ["priority-road", t("pr1Title"), t("pr1Body")],
    ["yield", t("pr2Title"), t("pr2Body")],
    ["roundabout", t("pr3Title"), t("pr3Body")],
    ["stop", t("pr4Title"), t("pr4Body")],
  ];
  return (
    <>
      <PageHero eyebrow={t("eyebrow")} title={t("title")} />
      <div className="mx-auto max-w-6xl px-5 py-14">
        <div className="grid gap-6 text-lg leading-relaxed text-ink-2 md:grid-cols-2 md:gap-12">
          <p>{t("p1")}</p><p>{t("p2")}</p>
        </div>
        <h2 className="mt-20 text-2xl font-semibold">{t("principlesTitle")}</h2>
        <div className="mt-8 grid gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-2">
          {principles.map(([sign, h, p]) => (
            <div key={h} className="flex gap-5 bg-surface p-7">
              <Sign sign={sign} className="size-10 shrink-0" aria-hidden />
              <div><h3 className="font-semibold">{h}</h3><p className="mt-1.5 leading-relaxed text-ink-2">{p}</p></div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
