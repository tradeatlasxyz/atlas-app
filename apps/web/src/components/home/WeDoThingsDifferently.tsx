"use client";

import { motion } from "framer-motion";
import { useRef, useState, useEffect, useCallback } from "react";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const featureCards = [
  {
    id: 1,
    title: "Institutional\nGrade Validation",
    description:
      "Combinatorial Purged Cross Validation, Probability of Backtest Overfitting, Deflated Sharpe Ratio, Monte Carlo confidence intervals.",
    illustration: "grid",
    image: "/brand/atlas/landing/features/card-grid.png",
    imageHeight: "85%",
  },
  {
    id: 2,
    title: "AI Evolved Strategies\nNot Human Guesswork",
    description:
      "Genetic algorithms, Bayesian optimization, and multi objective search continuously evolve robust strategies beyond human intuition.",
    illustration: "shield",
    image: "/brand/atlas/landing/features/card-shield.png",
    imageHeight: "50%",
  },
  {
    id: 3,
    title: "99 Percent Strategy\nRejection Rate",
    description:
      "A strict statistical validation pipeline filters out fragile, overfit, and noise driven strategies before they ever touch capital.",
    illustration: "pulse",
    image: "/brand/atlas/landing/features/card-pulse.png",
    imageHeight: "40%",
    titleMaxWidth: "320px",
  },
  {
    id: 4,
    title: "Continuous Research\nFlywheel",
    description:
      "Automated discovery, testing, deployment, monitoring, and retirement ensure strategies adapt as market conditions change.",
    illustration: "nodes",
    image: "/brand/atlas/landing/features/card-nodes.png",
    imageHeight: "85%",
  },
  {
    id: 5,
    title: "Hedge Fund Infrastructure\nDeFi Access",
    description:
      "Institutional grade quantitative research deployed through non custodial vault architecture, accessible without traditional barriers.",
    illustration: "chart",
    image: "/brand/atlas/landing/features/card-chart.png",
    imageHeight: "85%",
  },
];

/* Card illustration using real Figma-exported images */
function CardIllustration({ image, height }: { image: string; height: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", flex: 1, minHeight: "60px", maxHeight: "80px" }}>
      <img
        src={image}
        alt=""
        draggable={false}
        className="illustration-tint"
        style={{
          maxHeight: "80px",
          width: "auto",
          objectFit: "contain",
          opacity: 1,
          pointerEvents: "none",
        }}
      />
    </div>
  );
}

function FeatureCard({
  card,
  index,
  delayOffset = 0,
}: {
  card: (typeof featureCards)[0];
  index: number;
  delayOffset?: number;
}) {
  const font = "var(--font-secondary, Inter, sans-serif)";

  return (
    <motion.div
      key={card.id}
      initial={{ opacity: 0, y: 50 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{
        duration: 0.7,
        delay: delayOffset + index * 0.12,
        ease: EASE,
      }}
      whileHover={{
        y: -8,
        transition: { duration: 0.3, ease: EASE },
      }}
      className="rounded-3xl p-6 md:p-8 flex flex-col justify-between relative overflow-hidden cursor-pointer flex-shrink-0 snap-center"
      style={{
        border: "1px solid var(--foreground)",
        background: "var(--card-bg, var(--background))",
        minHeight: "320px",
        width: "calc(100% - 32px)",
        maxWidth: "340px",
      }}
    >
      <div>
        <h3
          style={{
            fontFamily: font,
            fontSize: "20px",
            fontWeight: 400,
            lineHeight: 1.2,
            color: "var(--foreground)",
            maxWidth: card.titleMaxWidth || "240px",
            whiteSpace: "pre-line",
          }}
        >
          {card.title}
        </h3>
      </div>

      <CardIllustration image={card.image} height={card.imageHeight} />

      <p
        style={{
          fontFamily: font,
          fontSize: "12px",
          lineHeight: 1.5,
          color: "var(--foreground)",
          opacity: 0.6,
          maxWidth: "260px",
        }}
      >
        {card.description}
      </p>
    </motion.div>
  );
}

export function WeDoThingsDifferently() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const scrollToIndex = useCallback((index: number) => {
    const container = scrollRef.current;
    if (!container) return;
    const cards = container.children;
    if (cards[index]) {
      (cards[index] as HTMLElement).scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  }, []);

  // Track active card via scroll position
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    const handleScroll = () => {
      const containerRect = container.getBoundingClientRect();
      const containerCenter = containerRect.left + containerRect.width / 2;
      let closestIdx = 0;
      let closestDist = Infinity;

      Array.from(container.children).forEach((child, idx) => {
        const childRect = child.getBoundingClientRect();
        const childCenter = childRect.left + childRect.width / 2;
        const dist = Math.abs(childCenter - containerCenter);
        if (dist < closestDist) {
          closestDist = dist;
          closestIdx = idx;
        }
      });

      setActiveIndex(closestIdx);
    };

    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => container.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <section className="py-16 md:py-24 px-4 md:px-6">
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
            We do things
            <br />
            differently.
          </h2>
        </motion.div>

        {/* Feature cards — snap-scroll one by one */}
        <div
          ref={scrollRef}
          className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-4 items-stretch"
          style={{
            scrollbarWidth: "none",
            msOverflowStyle: "none",
            paddingLeft: "16px",
            paddingRight: "16px",
          }}
        >
          {featureCards.map((card, idx) => (
            <FeatureCard key={card.id} card={card} index={idx} />
          ))}
        </div>

        {/* Dot indicators */}
        <div className="flex justify-center gap-1.5 mt-6">
          {featureCards.map((card, idx) => (
            <button
              key={card.id}
              onClick={() => scrollToIndex(idx)}
              aria-label={`Go to card ${idx + 1}`}
              className="transition-all duration-300"
              style={{
                width: "6px",
                height: "6px",
                borderRadius: "50%",
                background: "var(--foreground)",
                opacity: activeIndex === idx ? 1 : 0.25,
                border: "none",
                cursor: "pointer",
                padding: 0,
              }}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
