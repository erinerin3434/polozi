/**
 * Original SVG drawings of common road signs (Vienna Convention shapes).
 * Drawn from geometric primitives for this project — no third-party artwork.
 */
import type { SVGProps } from "react";

export const SIGN_KEYS = ["stop", "yield", "priority-road", "end-priority", "no-entry", "roundabout"] as const;
export type SignKey = (typeof SIGN_KEYS)[number];

type Props = SVGProps<SVGSVGElement> & { sign: SignKey; title?: string };

export function Sign({ sign, title, ...props }: Props) {
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={title ?? sign} {...props}>
      {title ? <title>{title}</title> : null}
      {SIGN_ART[sign]}
    </svg>
  );
}

const RED = "#c42f27";
const BLUE = "#1d55b3";
const YELLOW = "#f2b400";

const octagon = "29.3,1 70.7,1 99,29.3 99,70.7 70.7,99 29.3,99 1,70.7 1,29.3";
const octagonInner = "31.5,6 68.5,6 94,31.5 94,68.5 68.5,94 31.5,94 6,68.5 6,31.5";

const arrow = (
  <g>
    <path d="M50 22 A28 28 0 0 1 76.5 41" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="butt" />
    <path d="M83 36 L79 52 L66.5 43.5 Z" fill="#fff" />
  </g>
);

const SIGN_ART: Record<SignKey, React.ReactNode> = {
  stop: (
    <g>
      <polygon points={octagon} fill="#fff" />
      <polygon points={octagonInner} fill={RED} />
      <text x="50" y="59.5" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontWeight="700" fontSize="26" fill="#fff" letterSpacing="0.5">STOP</text>
    </g>
  ),
  yield: (
    <g>
      <polygon points="3,10 97,10 50,94" fill="#fff" stroke="#e3e0d8" strokeWidth="1" strokeLinejoin="round" />
      <polygon points="8,13 92,13 50,88" fill="none" stroke={RED} strokeWidth="9" strokeLinejoin="round" />
    </g>
  ),
  "priority-road": (
    <g>
      <polygon points="50,2 98,50 50,98 2,50" fill="#fff" stroke="#c9c5bb" strokeWidth="1.5" strokeLinejoin="round" />
      <polygon points="50,19 81,50 50,81 19,50" fill={YELLOW} />
    </g>
  ),
  "end-priority": (
    <g>
      <defs><clipPath id="sign-ep"><polygon points="50,2 98,50 50,98 2,50" /></clipPath></defs>
      <polygon points="50,2 98,50 50,98 2,50" fill="#fff" stroke="#c9c5bb" strokeWidth="1.5" strokeLinejoin="round" />
      <polygon points="50,19 81,50 50,81 19,50" fill={YELLOW} />
      <g clipPath="url(#sign-ep)" stroke="#2b2b2b" strokeWidth="3">
        <line x1="22" y1="12" x2="88" y2="78" /><line x1="16" y1="18" x2="82" y2="84" />
        <line x1="28" y1="6" x2="94" y2="72" /><line x1="10" y1="24" x2="76" y2="90" />
      </g>
    </g>
  ),
  "no-entry": (
    <g>
      <circle cx="50" cy="50" r="48" fill="#fff" />
      <circle cx="50" cy="50" r="45" fill={RED} />
      <rect x="18" y="41" width="64" height="18" rx="1.5" fill="#fff" />
    </g>
  ),
  roundabout: (
    <g>
      <circle cx="50" cy="50" r="48" fill="#fff" />
      <circle cx="50" cy="50" r="45" fill={BLUE} />
      {arrow}
      <g transform="rotate(120 50 50)">{arrow}</g>
      <g transform="rotate(240 50 50)">{arrow}</g>
    </g>
  ),
};

export function isSignImage(path?: string | null): path is `sign:${SignKey}` {
  return !!path && path.startsWith("sign:") && (SIGN_KEYS as readonly string[]).includes(path.slice(5));
}
