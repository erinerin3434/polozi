import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { LocaleSwitcher } from "./locale-switcher";

export async function SiteFooter() {
  const t = await getTranslations("footer");
  const n = await getTranslations("nav");
  const cols = [
    { title: t("product"), links: [["/#features", n("features")], ["/#intersections", n("intersections")], ["/pricing", n("pricing")], ["/faq", n("faq")]] },
    { title: t("company"), links: [["/about", n("about")], ["/contact", n("contact")]] },
    { title: t("legal"), links: [["/privacy", t("privacy")], ["/terms", t("terms")]] },
  ];
  return (
    <footer className="bg-asphalt text-white/70">
      <div className="mx-auto max-w-6xl px-5 pb-10 pt-14">
        <div className="grid gap-10 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <Logo inverse />
            <p className="mt-4 max-w-xs text-sm leading-relaxed">{t("tagline")}</p>
            <LocaleSwitcher tone="dark" className="mt-6" />
          </div>
          {cols.map((c) => (
            <div key={c.title}>
              <h2 className="eyebrow !text-white/45">{c.title}</h2>
              <ul className="mt-4 space-y-2.5 text-sm">
                {c.links.map(([href, label]) => (
                  <li key={href}><Link href={href} className="transition-colors hover:text-white">{label}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="lane mt-12 text-white/10" />
        <div className="mt-6 flex flex-col gap-4 text-xs leading-relaxed text-white/45 md:flex-row md:justify-between">
          <p className="max-w-2xl">{t("disclaimer")}</p>
          <p className="shrink-0">{t("rights", { year: new Date().getFullYear() })}</p>
        </div>
      </div>
    </footer>
  );
}
