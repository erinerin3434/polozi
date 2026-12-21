import { getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";

export const FAQ_IDS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export async function FaqList({ ids = FAQ_IDS }: { ids?: readonly number[] }) {
  const t = await getTranslations("faq");
  return (
    <div className="divide-y divide-line border-y border-line">
      {ids.map((i) => (
        <details key={i} className="group py-1 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-4 text-left text-[17px] font-medium">
            {t(`q${i}`)}
            <Plus className="size-5 shrink-0 text-muted transition-transform duration-200 group-open:rotate-45" aria-hidden />
          </summary>
          <p className="max-w-3xl pb-5 leading-relaxed text-ink-2">{t(`a${i}`)}</p>
        </details>
      ))}
    </div>
  );
}

export async function faqJsonLd() {
  const t = await getTranslations("faq");
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ_IDS.map((i) => ({ "@type": "Question", name: t(`q${i}`), acceptedAnswer: { "@type": "Answer", text: t(`a${i}`) } })),
  };
}
