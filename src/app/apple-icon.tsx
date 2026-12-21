import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#f6f5f1" }}>
        <svg width="140" height="140" viewBox="0 0 32 32">
          <rect x="5.4" y="5.4" width="21.2" height="21.2" rx="3" transform="rotate(45 16 16)" fill="#12161b" />
          <rect x="9.3" y="9.3" width="13.4" height="13.4" rx="1.6" transform="rotate(45 16 16)" fill="#f2b400" />
          <path d="M11.6 16.3l3 3 5.9-6.3" fill="none" stroke="#12161b" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    ),
    size,
  );
}
