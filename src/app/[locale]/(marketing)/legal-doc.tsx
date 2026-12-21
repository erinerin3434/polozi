import { PageHero } from "@/components/marketing/page-hero";

export function LegalDoc({ title, doc, updatedLabel }: {
  title: string; updatedLabel: string;
  doc: { updated: string; intro: string; sections: { h: string; p: string[] }[] };
}) {
  return (
    <>
      <PageHero title={title} lead={doc.intro} />
      <div className="mx-auto max-w-3xl px-5 py-14">
        <p className="eyebrow">{updatedLabel}: {doc.updated}</p>
        {doc.sections.map((s, i) => (
          <section key={s.h} className="mt-10">
            <h2 className="text-xl font-semibold"><span className="mr-2 font-mono text-sm text-muted">{String(i + 1).padStart(2, "0")}</span>{s.h}</h2>
            {s.p.length > 1 ? (
              <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-ink-2 marker:text-faint">{s.p.map((p) => <li key={p}>{p}</li>)}</ul>
            ) : <p className="mt-3 leading-relaxed text-ink-2">{s.p[0]}</p>}
          </section>
        ))}
      </div>
    </>
  );
}
