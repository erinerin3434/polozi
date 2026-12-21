import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  ArrowRight, BookOpen, Timer, NotebookPen, Waypoints, LineChart, Languages, ShieldCheck, Scale, Tag,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Sign } from "@/components/brand/signs";
import { IntersectionBoard } from "@/components/intersections/board";
import { QuestionPreview } from "@/components/marketing/question-preview";
import { IntersectionDemo } from "@/components/marketing/intersection-demo";
import { PricingPlans } from "@/components/marketing/pricing-plans";
import { FaqList } from "@/components/marketing/faq-list";
import { getPublicPricing } from "@/lib/data/public-settings";
import { pageMetadata } from "@/lib/seo";
import { SITE_URL } from "@/lib/env";
import type { Scene } from "@/lib/intersections/types";

export const revalidate = 300;

export async function generateMetadata({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({ locale, path: "/", title: t("homeTitle"), description: t("homeDescription") });
}

const heroScene: Scene = {
  layout: "cross",
  priority: ["N", "S"],
  approaches: { N: { sign: "priority-road" }, S: { sign: "priority-road" }, E: { sign: "yield" }, W: { sign: "stop" } },
  vehicles: [
    { id: "A", type: "car", from: "S", to: "W", color: "blue" },
    { id: "B", type: "bus", from: "N", to: "S", color: "amber" },
    { id: "C", type: "car", from: "E", to: "W", color: "red" },
  ],
};

function SectionHead({ eyebrow, title, body, center }: { eyebrow: string; title: string; body?: string; center?: boolean }) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-semibold leading-tight sm:text-4xl">{title}</h2>
      {body ? <p className="mt-4 text-lg leading-relaxed text-ink-2">{body}</p> : null}
    </div>
  );
}

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const { freeDailyLimit, priceMkd, premiumDays } = await getPublicPricing();

  const steps = [
    { n: "01", title: t("how1Title"), body: t("how1Body") },
    { n: "02", title: t("how2Title"), body: t("how2Body") },
    { n: "03", title: t("how3Title"), body: t("how3Body") },
  ];
  const features = [
    { icon: BookOpen, title: t("f1Title"), body: t("f1Body") },
    { icon: Timer, title: t("f2Title"), body: t("f2Body") },
    { icon: NotebookPen, title: t("f3Title"), body: t("f3Body") },
    { icon: Waypoints, title: t("f4Title"), body: t("f4Body") },
    { icon: LineChart, title: t("f5Title"), body: t("f5Body") },
    { icon: Languages, title: t("f6Title"), body: t("f6Body") },
  ];
  const why = [
    { icon: ShieldCheck, title: t("why1Title"), body: t("why1Body") },
    { icon: Scale, title: t("why2Title"), body: t("why2Body") },
    { icon: Tag, title: t("why3Title"), body: t("why3Body") },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": `${SITE_URL}/#org`, name: "Polozi.mk", url: SITE_URL, logo: `${SITE_URL}/icon.svg` },
      { "@type": "WebSite", "@id": `${SITE_URL}/#website`, url: SITE_URL, name: "Polozi.mk", inLanguage: ["mk", "sq", "en"], publisher: { "@id": `${SITE_URL}/#org` } },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-10 sm:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:pb-28">
          <div className="animate-rise">
            <p className="eyebrow">{t("eyebrow")}</p>
            <h1 lang="mk" className="mt-5 text-[2.6rem] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-6xl lg:text-[4.1rem]">
              {t("title").split(". ").map((w, i, a) => (
                <span key={i} className="block">
                  {w.replace(/\.$/, "")}<span className="text-signal">.</span>
                  {i < a.length - 1 ? " " : ""}
                </span>
              ))}
            </h1>
            {t("titleTranslation") ? <p className="mt-3 font-mono text-sm text-muted">{t("titleTranslation")}</p> : null}
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-2">{t("lead")}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg"><Link href="/register">{t("ctaPrimary")} <ArrowRight /></Link></Button>
              <Button asChild size="lg" variant="outline"><Link href="/#how">{t("ctaSecondary")}</Link></Button>
            </div>
            <p className="mt-4 text-sm text-muted">{t("heroNote", { limit: freeDailyLimit })}</p>
          </div>

          <div className="relative animate-rise [animation-delay:120ms]">
            <div className="relative mx-auto max-w-[480px] rounded-lg bg-asphalt p-3 shadow-pop">
              <div className="flex items-center gap-1.5 px-2 pb-3 pt-1">
                <span className="size-2.5 rounded-full bg-white/15" /><span className="size-2.5 rounded-full bg-white/15" /><span className="size-2.5 rounded-full bg-white/15" />
              </div>
              <div className="overflow-hidden rounded-md"><IntersectionBoard scene={heroScene} label={t("intersectionTitle")} /></div>
            </div>
            <div aria-hidden className="absolute -left-2 top-10 hidden rotate-[-6deg] rounded-md bg-surface p-2.5 shadow-lift sm:block lg:-left-8">
              <Sign sign="yield" className="size-12" />
            </div>
            <div aria-hidden className="absolute -right-1 bottom-16 hidden rotate-[5deg] rounded-md bg-surface p-2.5 shadow-lift sm:block lg:-right-6">
              <Sign sign="priority-road" className="size-12" />
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-20 border-t border-line bg-surface">
        <div className="mx-auto max-w-6xl px-5 py-20 lg:py-24">
          <SectionHead eyebrow={t("howEyebrow")} title={t("howTitle")} />
          <ol className="relative mt-14 grid gap-10 md:grid-cols-3 md:gap-8">
            <div aria-hidden className="lane absolute left-0 right-0 top-[15px] hidden text-signal md:block" />
            {steps.map((s) => (
              <li key={s.n} className="relative">
                <span className="relative inline-grid h-8 place-items-center rounded-xs bg-ink px-2.5 font-mono text-sm font-medium text-white">{s.n}</span>
                <h3 className="mt-5 text-xl font-semibold">{s.title}</h3>
                <p className="mt-2 leading-relaxed text-ink-2">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Preview */}
      <section className="border-t border-line">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 lg:grid-cols-2 lg:py-24">
          <SectionHead eyebrow={t("previewEyebrow")} title={t("previewTitle")} body={t("previewBody")} />
          <QuestionPreview />
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-20 border-t border-line bg-surface">
        <div className="mx-auto max-w-6xl px-5 py-20 lg:py-24">
          <SectionHead eyebrow={t("featuresEyebrow")} title={t("featuresTitle")} />
          <div className="mt-12 grid border-l border-t border-line sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div key={f.title} className="group border-b border-r border-line p-7 transition-colors hover:bg-paper">
                <f.icon className="size-5 text-ink transition-transform duration-300 group-hover:-translate-y-0.5" aria-hidden />
                <h3 className="mt-5 text-lg font-semibold">{f.title}</h3>
                <p className="mt-2 leading-relaxed text-ink-2">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Intersections */}
      <section id="intersections" className="scroll-mt-20 bg-asphalt text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 lg:grid-cols-[1fr_1.05fr] lg:py-28">
          <div>
            <p className="eyebrow !text-signal">{t("intersectionEyebrow")}</p>
            <h2 className="mt-3 text-3xl font-semibold leading-tight sm:text-4xl">{t("intersectionTitle")}</h2>
            <p className="mt-4 max-w-lg text-lg leading-relaxed text-white/70">{t("intersectionBody")}</p>
            <Button asChild variant="signal" size="lg" className="mt-8"><Link href="/app/intersections">{t("intersectionCta")} <ArrowRight /></Link></Button>
          </div>
          <IntersectionDemo />
        </div>
      </section>

      {/* Why */}
      <section className="border-b border-line">
        <div className="mx-auto max-w-6xl px-5 py-20 lg:py-24">
          <SectionHead eyebrow={t("whyEyebrow")} title={t("whyTitle")} />
          <div className="mt-12 grid gap-10 md:grid-cols-3">
            {why.map((w) => (
              <div key={w.title} className="border-t-2 border-ink pt-6">
                <w.icon className="size-5" aria-hidden />
                <h3 className="mt-4 text-lg font-semibold">{w.title}</h3>
                <p className="mt-2 leading-relaxed text-ink-2">{w.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="bg-surface">
        <div className="mx-auto max-w-4xl px-5 py-20 lg:py-24">
          <SectionHead center eyebrow={t("pricingEyebrow")} title={t("pricingTitle")} />
          <PricingPlans className="mt-12" limit={freeDailyLimit} price={priceMkd} days={premiumDays} />
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-line">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 lg:grid-cols-[1fr_2fr] lg:py-24">
          <div>
            <SectionHead eyebrow={t("faqEyebrow")} title={t("faqTitle")} />
            <Button asChild variant="link" className="mt-4"><Link href="/faq">{t("faqMore")} <ArrowRight /></Link></Button>
          </div>
          <FaqList ids={[1, 2, 4, 7]} />
        </div>
      </section>

      {/* Final CTA */}
      <section className="px-5 pb-20">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-lg bg-signal px-8 py-14 sm:px-14">
          <div aria-hidden className="lane absolute inset-x-0 bottom-6 text-ink/15" />
          <h2 className="max-w-xl text-3xl font-semibold leading-tight sm:text-4xl">{t("finalTitle")}</h2>
          <p className="mt-3 text-lg text-ink/75">{t("finalBody")}</p>
          <Button asChild size="lg" className="mt-8"><Link href="/register">{t("finalCta")} <ArrowRight /></Link></Button>
        </div>
      </section>
    </>
  );
}
