import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Polozi.mk";

const SUB: Record<string, string> = {
  mk: "Подготовка за теоретскиот возачки испит",
  sq: "Përgatitje për provimin teorik të shoferit",
  en: "Driving theory exam preparation",
};

export default async function OG({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#15191f", padding: 72, color: "#fff" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <svg width="72" height="72" viewBox="0 0 32 32">
            <rect x="5.4" y="5.4" width="21.2" height="21.2" rx="3" transform="rotate(45 16 16)" fill="#ffffff" />
            <rect x="9.3" y="9.3" width="13.4" height="13.4" rx="1.6" transform="rotate(45 16 16)" fill="#f2b400" />
            <path d="M11.6 16.3l3 3 5.9-6.3" fill="none" stroke="#12161b" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div style={{ fontSize: 44, fontWeight: 700 }}>polozi.mk</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1.05 }}>Подготви се. Вежбај. Положи.</div>
          <div style={{ fontSize: 36, color: "rgba(255,255,255,0.65)", marginTop: 24 }}>{SUB[locale] ?? SUB.mk}</div>
        </div>
        <div style={{ display: "flex", height: 6, background: "repeating-linear-gradient(90deg,#f2b400 0 40px,transparent 40px 70px)" }} />
      </div>
    ),
    size,
  );
}
