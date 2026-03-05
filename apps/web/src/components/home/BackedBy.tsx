"use client";

import { motion } from "framer-motion";
import { PixelReveal } from "@/components/home/PixelReveal";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function BackedBy() {
  return (
    <section className="py-10 md:py-24 px-4 md:px-6">
      <div className="max-w-[1400px] mx-auto">
        {/* Section heading */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: EASE }}
          className="text-center"
          style={{ marginBottom: "60px" }}
        >
          <h2
            className="tracking-tight leading-[1.1] md:mx-auto"
            style={{
              fontFamily: "var(--font-display)",
              fontSize: "clamp(32px, 6vw, 72px)",
              fontWeight: 600,
              letterSpacing: "-0.02em",
              maxWidth: "900px",
              color: "var(--foreground)",
            }}
          >
            Backed by
          </h2>
        </motion.div>

        {/* Real partner logos from Figma export */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.2, ease: EASE }}
          className="flex items-center justify-center"
          style={{ marginBottom: "48px" }}
        >
          <img
            src="/brand/atlas/landing/backed-by-logos.png"
            alt="Backed by District and dHEDGE"
            className="illustration-tint"
            style={{
              maxWidth: "280px",
              width: "100%",
              height: "auto",
            }}
          />
        </motion.div>

        {/* Halftone illustration with pixel reveal animation */}
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1, delay: 0.3 }}
          className="flex justify-center"
          style={{ marginTop: "40px", marginBottom: "40px" }}
        >
          <div style={{ width: "100%", maxWidth: "600px" }}>
            <PixelReveal
              src="/brand/atlas/landing/halftone-illustration.png"
              alt="Atlas halftone illustration"
            />
          </div>
        </motion.div>

      </div>
    </section>
  );
}
