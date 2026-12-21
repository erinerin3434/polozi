import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { Sign } from "@/components/brand/signs";
import { LocaleSwitcher } from "@/components/site/locale-switcher";

export default async function AuthLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("auth");
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_minmax(0,520px)]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="Polozi.mk"><Logo /></Link>
          <LocaleSwitcher />
        </div>
        <main id="main" className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-12">{children}</main>
      </div>
      <aside className="relative hidden overflow-hidden bg-asphalt text-white lg:flex lg:flex-col lg:justify-end lg:p-12">
        <div aria-hidden className="absolute inset-0">
          <div className="lane-v absolute bottom-0 left-1/2 top-0 text-white/12" />
          <div className="absolute left-[18%] top-[16%] rotate-[-8deg] animate-rise"><Sign sign="stop" className="size-24 drop-shadow-xl" /></div>
          <div className="absolute right-[16%] top-[30%] rotate-[6deg] animate-rise [animation-delay:120ms]"><Sign sign="priority-road" className="size-20 drop-shadow-xl" /></div>
          <div className="absolute left-[30%] top-[46%] rotate-[-3deg] animate-rise [animation-delay:240ms]"><Sign sign="roundabout" className="size-16 drop-shadow-xl" /></div>
        </div>
        <div className="relative">
          <h2 className="max-w-sm text-3xl font-semibold leading-tight">{t("sideTitle")}</h2>
          <p className="mt-3 max-w-sm leading-relaxed text-white/65">{t("sideBody")}</p>
        </div>
      </aside>
    </div>
  );
}
