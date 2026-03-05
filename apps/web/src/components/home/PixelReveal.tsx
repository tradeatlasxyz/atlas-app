"use client";

import { useRef, useEffect, useState, useCallback } from "react";

interface PixelRevealProps {
    src: string;
    alt?: string;
    isDark?: boolean;
    /** Total animation duration in ms */
    duration?: number;
    /** Base pixel block size — smaller = finer grain */
    blockSize?: number;
}

// Fisher-Yates shuffle
function shuffle<T>(arr: T[]): T[] {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

// Ease curve — fast start, slow end for a cinematic feel
function easeOutQuart(t: number): number {
    return 1 - Math.pow(1 - t, 4);
}

export function PixelReveal({
    src,
    alt = "",
    isDark = false,
    duration = 10000,
    blockSize = 6,
}: PixelRevealProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
    const [imageLoaded, setImageLoaded] = useState(false);
    const imageRef = useRef<HTMLImageElement | null>(null);
    const animFrameRef = useRef<number>(0);
    const hasStartedRef = useRef(false);

    // Load the image
    useEffect(() => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
            imageRef.current = img;
            setImageLoaded(true);
        };
        img.src = src;
    }, [src]);

    // Measure container width and compute canvas dimensions
    useEffect(() => {
        if (!imageRef.current || !containerRef.current) return;

        const measure = () => {
            const containerWidth = containerRef.current!.clientWidth;
            const img = imageRef.current!;
            const aspect = img.naturalHeight / img.naturalWidth;
            const w = containerWidth;
            const h = Math.round(containerWidth * aspect);
            setDimensions({ width: w, height: h });
        };

        measure();
        const ro = new ResizeObserver(measure);
        ro.observe(containerRef.current);
        return () => ro.disconnect();
    }, [imageLoaded]);

    // Main pixel-reveal animation
    const runAnimation = useCallback(() => {
        const canvas = canvasRef.current;
        const img = imageRef.current;
        if (!canvas || !img || dimensions.width === 0) return;
        if (hasStartedRef.current) return;
        hasStartedRef.current = true;

        const imgEl = img;
        const ctx = canvas.getContext("2d", { alpha: true })!;
        const { width: W, height: H } = dimensions;

        canvas.width = W;
        canvas.height = H;

        // Draw full image to offscreen canvas
        const offscreen = document.createElement("canvas");
        offscreen.width = W;
        offscreen.height = H;
        const offCtx = offscreen.getContext("2d")!;
        offCtx.drawImage(imgEl, 0, 0, W, H);
        const fullImageData = offCtx.getImageData(0, 0, W, H);

        // Phase sizes
        const coarseSize = blockSize * 5;
        const medSize = blockSize * 2;
        const fineSize = blockSize;

        // Build shuffled index arrays for each phase
        function buildGrid(bs: number) {
            const cols = Math.ceil(W / bs);
            const rows = Math.ceil(H / bs);
            const total = cols * rows;
            return {
                cols,
                rows,
                total,
                order: shuffle(Array.from({ length: total }, (_, i) => i)),
            };
        }

        const coarse = buildGrid(coarseSize);
        const med = buildGrid(medSize);
        const fine = buildGrid(fineSize);

        // Helper: sample center pixel of a block and fill
        function drawBlockSampled(bx: number, by: number, bw: number, bh: number) {
            const cx = Math.min(bx + Math.floor(bw / 2), W - 1);
            const cy = Math.min(by + Math.floor(bh / 2), H - 1);
            const idx = (cy * W + cx) * 4;
            const r = fullImageData.data[idx];
            const g = fullImageData.data[idx + 1];
            const b = fullImageData.data[idx + 2];
            const a = fullImageData.data[idx + 3];
            ctx.fillStyle = `rgba(${r},${g},${b},${a / 255})`;
            ctx.fillRect(bx, by, Math.min(bw, W - bx), Math.min(bh, H - by));
        }

        // Helper: draw exact pixels from source
        function drawBlockExact(bx: number, by: number, bw: number, bh: number) {
            const clampW = Math.min(bw, W - bx);
            const clampH = Math.min(bh, H - by);
            if (clampW > 0 && clampH > 0) {
                const slice = offCtx.getImageData(bx, by, clampW, clampH);
                ctx.putImageData(slice, bx, by);
            }
        }

        // Clear canvas
        ctx.clearRect(0, 0, W, H);

        // Track how many blocks we've drawn per phase
        let lastCoarse = 0;
        let lastMed = 0;
        let lastFine = 0;

        let startTime: number | null = null;

        function animate(time: number) {
            if (!startTime) startTime = time;
            const elapsed = time - startTime;
            const rawProgress = Math.min(elapsed / duration, 1);
            const progress = easeOutQuart(rawProgress);

            // Phase 1: Coarse (progress 0 → 0.30)
            const coarseP = Math.min(progress / 0.3, 1);
            const coarseTarget = Math.floor(coarseP * coarse.total);
            for (let i = lastCoarse; i < coarseTarget; i++) {
                const idx = coarse.order[i];
                const col = idx % coarse.cols;
                const row = Math.floor(idx / coarse.cols);
                drawBlockSampled(col * coarseSize, row * coarseSize, coarseSize, coarseSize);
            }
            lastCoarse = coarseTarget;

            // Phase 2: Medium (progress 0.20 → 0.65)
            if (progress > 0.2) {
                const medP = Math.min((progress - 0.2) / 0.45, 1);
                const medTarget = Math.floor(medP * med.total);
                for (let i = lastMed; i < medTarget; i++) {
                    const idx = med.order[i];
                    const col = idx % med.cols;
                    const row = Math.floor(idx / med.cols);
                    drawBlockSampled(col * medSize, row * medSize, medSize, medSize);
                }
                lastMed = medTarget;
            }

            // Phase 3: Fine / exact (progress 0.50 → 1.0)
            if (progress > 0.5) {
                const fineP = Math.min((progress - 0.5) / 0.5, 1);
                const fineTarget = Math.floor(fineP * fine.total);
                for (let i = lastFine; i < fineTarget; i++) {
                    const idx = fine.order[i];
                    const col = idx % fine.cols;
                    const row = Math.floor(idx / fine.cols);
                    drawBlockExact(col * fineSize, row * fineSize, fineSize, fineSize);
                }
                lastFine = fineTarget;
            }

            if (rawProgress < 1) {
                animFrameRef.current = requestAnimationFrame(animate);
            } else {
                // Final: draw the complete crisp image
                ctx.clearRect(0, 0, W, H);
                ctx.drawImage(imgEl, 0, 0, W, H);
            }
        }

        // Slight delay then begin
        const timer = setTimeout(() => {
            animFrameRef.current = requestAnimationFrame(animate);
        }, 200);

        return () => {
            clearTimeout(timer);
            cancelAnimationFrame(animFrameRef.current);
            hasStartedRef.current = false;
        };
    }, [dimensions, blockSize, duration]);

    // Trigger animation when dimensions are ready
    useEffect(() => {
        if (imageLoaded && dimensions.width > 0) {
            const cleanup = runAnimation();
            return cleanup;
        }
    }, [imageLoaded, dimensions, runAnimation]);

    // Reset if src changes
    useEffect(() => {
        hasStartedRef.current = false;
    }, [src]);

    return (
        <div
            ref={containerRef}
            className="w-full relative z-10"
        >
            {/* Hidden img for accessibility */}
            <img
                src={src}
                alt={alt}
                style={{
                    position: "absolute",
                    width: 1,
                    height: 1,
                    overflow: "hidden",
                    opacity: 0,
                    pointerEvents: "none",
                }}
            />

            <canvas
                ref={canvasRef}
                style={{
                    width: "100%",
                    height: dimensions.height > 0 ? dimensions.height : "auto",
                    display: "block",
                    filter: isDark ? "invert(1)" : "none",
                }}
            />
        </div>
    );
}
