export const BRAND_NAME = "Atlas";
export const BRAND_WORDMARK = "atlas";
export const BRAND_DOMAIN = "tradeatlas.xyz";

export const TAGLINE = "Almost inhuman.";
export const HERO_HEADLINE = "Carrying the Future of On Chain Intelligence.";
export const HERO_BADGE = "Powered by AI Evolution";

export const BRAND_VOICE = ["Crypto", "New age", "Superior"] as const;

// Canonical brand colors from the Atlas rebrand guide.
export const BRAND_COLORS = {
  // Light (default)
  background: "#E9E9E9",
  foreground: "#232323",
  accent: "#C6B9FF",
  accent2: "#C6B9FF",
  muted: "#606060",

  // Dark
  backgroundDark: "#181818",
  backgroundSecondaryDark: "#202020",
  foregroundDark: "#E9E9E9",
  borderDark: "rgba(255, 255, 255, 0.12)",
} as const;

export const BRAND_ASSETS = {
  // SVG logos – crisp at every size, theme-aware variants available
  logoFullPrimary: "/brand/atlas/logo-full-primary.svg", // dark text + accent mark (for light bg)
  logoFullNegative: "/brand/atlas/logo-full-negative.svg", // light text + accent mark (for dark bg)
  markAccent: "/brand/atlas/mark-accent.svg", // purple mark icon
  markLight: "/brand/atlas/mark-light.svg", // light mark icon (for dark bg)

  // PNG fallbacks
  logoPrimary: "/brand/atlas/logo-primary.png",
  logoBlack: "/brand/atlas/logo-black.png",
  logoNegative: "/brand/atlas/logo-negative.png",
  logoIconOg: "/brand/atlas/logo-icon-og.png",
  logoIconWhite: "/brand/atlas/logo-icon-white.png",

  // Legacy (kept for backward compat – points to the PNG mark)
  mark: "/brand/atlas/mark-only.png",
  markOnly: "/brand/atlas/mark-only.png",

  // Noise textures
  noiseLight: "/brand/atlas/noise-light.jpg",
  noiseDark: "/brand/atlas/noise-dark.jpg",
} as const;

export const DOCS_URL = "https://docs.tradeatlas.xyz";

export const SOCIAL_URLS = {
  x: process.env.NEXT_PUBLIC_X_URL || "https://x.com/tradeatlas",
} as const;
