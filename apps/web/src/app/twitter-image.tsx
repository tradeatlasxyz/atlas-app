/* eslint-disable @next/next/no-img-element */
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";

// Image metadata for social cards (2:1 aspect ratio)
export const size = {
  width: 1200,
  height: 600,
};
export const contentType = "image/png";
export const runtime = "nodejs";

// Image generation
export default async function TwitterImage() {
  // Load the full logo SVG
  const logoPath = path.join(process.cwd(), "public/brand/atlas/logo-full-negative.svg");
  const logoData = await readFile(logoPath, "utf8");
  const logoBase64 = Buffer.from(logoData).toString("base64");
  const logoSrc = `data:image/svg+xml;base64,${logoBase64}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#181818",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        {/* Background gradient */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "radial-gradient(circle at 50% 40%, rgba(198, 185, 255, 0.25), transparent 60%)",
          }}
        />

        {/* Logo */}
        <img
          src={logoSrc}
          width={360}
          height={144}
          style={{ marginBottom: 24 }}
          alt="Atlas"
        />

        {/* Tagline */}
        <p
          style={{
            color: "#909090",
            fontSize: 24,
            fontStyle: "italic",
            marginTop: 12,
          }}
        >
          Almost inhuman.
        </p>

        {/* Headline */}
        <p
          style={{
            color: "#E9E9E9",
            fontSize: 32,
            fontWeight: 300,
            marginTop: 20,
            textAlign: "center",
            maxWidth: 700,
          }}
        >
          Carrying the Future of On Chain Intelligence.
        </p>
      </div>
    ),
    {
      ...size,
    }
  );
}
