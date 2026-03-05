import "../styles/globals.css";
import { ReactNode } from "react";
import { Providers } from "./providers";
import { ThemeProvider } from "@/components/theme-provider";
import { Inter } from "next/font/google";
import localFont from "next/font/local";
import { BRAND_NAME, HERO_BADGE, HERO_HEADLINE, TAGLINE } from "@/config/brand";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: BRAND_NAME,
  description: `${HERO_HEADLINE} ${HERO_BADGE} ${TAGLINE}`,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const fontBody = Inter({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

const fontDisplay = localFont({
  src: [
    {
      path: "../assets/fonts/FunnelDisplay-Variable.ttf",
      style: "normal",
    },
  ],
  variable: "--font-display",
  display: "swap",
});

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${fontBody.variable} ${fontDisplay.variable}`} suppressHydrationWarning>
      <body className="min-h-screen font-body" suppressHydrationWarning>
        <ThemeProvider>
          <Providers>
            <div className="min-h-screen bg-background text-foreground transition-colors safe-area-content">
              {children}
            </div>
          </Providers>
        </ThemeProvider>
      </body>
    </html>
  );
}
