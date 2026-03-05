/* eslint-disable @next/next/no-img-element */
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";

// Image metadata
export const size = {
  width: 32,
  height: 32,
};
export const contentType = "image/png";
export const runtime = "nodejs";

// Image generation
export default async function Icon() {
  const logoPath = path.join(process.cwd(), "public/brand/atlas/mark-only.png");
  const logoData = await readFile(logoPath);
  const logoBase64 = logoData.toString("base64");
  const logoSrc = `data:image/png;base64,${logoBase64}`;

  return new ImageResponse(
    (
      <img
        src={logoSrc}
        width={size.width}
        height={size.height}
        style={{ borderRadius: 6 }}
        alt="Atlas"
      />
    ),
    {
      ...size,
    }
  );
}
