"use client";

import { useEffect, useRef } from "react";

const BRAND = "#c5baff";

const SETTINGS = {
    pixelSize: 4,
    sampleStep: 4,
    alphaThreshold: 10,
    introDuration: 1400,
    scatter: 60,
    shimmerStrength: 0.18,
    shimmerSpeed: 0.0018,
    drift: 2.5,
};

interface Particle {
    x: number;
    y: number;
    sx: number;
    sy: number;
    size: number;
    baseA: number;
    r: number;
    g: number;
    b: number;
    seed: number;
    delay: number;
}

export function PixelBitmapAnimation() {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const particlesRef = useRef<Particle[]>([]);
    const startTimeRef = useRef<number>(0);
    const rafIdRef = useRef<number>(0);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));

        function clamp(v: number, a: number, b: number) {
            return Math.max(a, Math.min(b, v));
        }

        function easeOutCubic(t: number) {
            return 1 - Math.pow(1 - t, 3);
        }

        function easeOutExpo(t: number) {
            return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
        }

        function resizeCanvasToContainer() {
            const rect = canvas!.getBoundingClientRect();
            canvas!.width = Math.floor(rect.width * dpr);
            canvas!.height = Math.floor(rect.height * dpr);
            ctx!.setTransform(1, 0, 0, 1, 0, 0);
        }

        function hexToRgb(hex: string) {
            const h = hex.replace("#", "").trim();
            const full =
                h.length === 3
                    ? h
                        .split("")
                        .map((x) => x + x)
                        .join("")
                    : h;
            const num = parseInt(full, 16);
            return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
        }

        function createStarCanvas() {
            const starCanvas = document.createElement("canvas");
            const size = 200;
            starCanvas.width = size;
            starCanvas.height = size;
            const starCtx = starCanvas.getContext("2d");
            if (!starCtx) return starCanvas;

            const centerX = size / 2;
            const centerY = size / 2;
            const outerRadius = size * 0.4;
            const innerRadius = size * 0.18;
            const points = 5;

            starCtx.fillStyle = "#ffffff";
            starCtx.beginPath();

            for (let i = 0; i < points * 2; i++) {
                const angle = (i * Math.PI) / points - Math.PI / 2;
                const radius = i % 2 === 0 ? outerRadius : innerRadius;
                const x = centerX + Math.cos(angle) * radius;
                const y = centerY + Math.sin(angle) * radius;

                if (i === 0) {
                    starCtx.moveTo(x, y);
                } else {
                    starCtx.lineTo(x, y);
                }
            }

            starCtx.closePath();
            starCtx.fill();

            return starCanvas;
        }

        function buildParticlesFromStar() {
            particlesRef.current = [];

            const rect = canvas!.getBoundingClientRect();
            const cw = Math.floor(rect.width * dpr);
            const ch = Math.floor(rect.height * dpr);

            const starCanvas = createStarCanvas();
            const starSize = Math.min(cw, ch) * 0.6;
            const w = Math.floor(starSize);
            const h = Math.floor(starSize);
            const ox = Math.floor((cw - w) / 2);
            const oy = Math.floor((ch - h) / 2);

            const off = document.createElement("canvas");
            off.width = w;
            off.height = h;
            const offCtx = off.getContext("2d");
            if (!offCtx) return;

            offCtx.clearRect(0, 0, w, h);
            offCtx.drawImage(starCanvas, 0, 0, w, h);
            const imgData = offCtx.getImageData(0, 0, w, h).data;

            const brand = hexToRgb(BRAND);

            const step = Math.max(2, Math.floor(SETTINGS.sampleStep * dpr));
            const pSize = Math.max(2, Math.floor(SETTINGS.pixelSize * dpr));

            for (let y = 0; y < h; y += step) {
                for (let x = 0; x < w; x += step) {
                    const idx = (y * w + x) * 4;
                    const a = imgData[idx + 3];

                    if (a <= SETTINGS.alphaThreshold) continue;

                    const tx = ox + x;
                    const ty = oy + y;

                    const angle = Math.random() * Math.PI * 2;
                    const dist =
                        (0.4 + Math.random() * 0.6) * SETTINGS.scatter * dpr;

                    particlesRef.current.push({
                        x: tx,
                        y: ty,
                        sx: tx + Math.cos(angle) * dist,
                        sy: ty + Math.sin(angle) * dist,
                        size: pSize,
                        baseA: a / 255,
                        r: brand.r,
                        g: brand.g,
                        b: brand.b,
                        seed: Math.random() * 1000,
                        delay: Math.random() * 380,
                    });
                }
            }
        }

        function draw(t: number) {
            const time = t - startTimeRef.current;

            ctx!.clearRect(0, 0, canvas!.width, canvas!.height);
            ctx!.imageSmoothingEnabled = false;

            for (const p of particlesRef.current) {
                const local = clamp(
                    (time - p.delay) / SETTINGS.introDuration,
                    0,
                    1
                );
                const k = easeOutExpo(local);

                const x = p.sx + (p.x - p.sx) * k;
                const y = p.sy + (p.y - p.sy) * k;

                const shimmer =
                    Math.sin(t * SETTINGS.shimmerSpeed + p.seed) *
                    SETTINGS.shimmerStrength;
                const driftX =
                    Math.sin(t * 0.0012 + p.seed) * SETTINGS.drift * dpr;
                const driftY =
                    Math.cos(t * 0.0011 + p.seed) * SETTINGS.drift * dpr;

                const alpha = clamp(
                    p.baseA * (0.75 + shimmer) * easeOutCubic(local),
                    0,
                    1
                );

                ctx!.fillStyle = `rgba(${p.r},${p.g},${p.b},${alpha})`;
                ctx!.fillRect(
                    Math.round(x + driftX),
                    Math.round(y + driftY),
                    p.size,
                    p.size
                );
            }

            rafIdRef.current = requestAnimationFrame(draw);
        }

        function start() {
            cancelAnimationFrame(rafIdRef.current);
            resizeCanvasToContainer();
            buildParticlesFromStar();
            startTimeRef.current = performance.now();
            rafIdRef.current = requestAnimationFrame(draw);
        }

        let resizeTimer: ReturnType<typeof setTimeout>;
        const handleResize = () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => start(), 120);
        };

        window.addEventListener("resize", handleResize);
        start();

        return () => {
            window.removeEventListener("resize", handleResize);
            cancelAnimationFrame(rafIdRef.current);
        };
    }, []);

    return (
        <div
            style={{
                width: "100%",
                height: "100%",
                position: "relative",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
            }}
        >
            <canvas
                ref={canvasRef}
                style={{
                    width: "100%",
                    height: "100%",
                    display: "block",
                }}
            />
        </div>
    );
}
