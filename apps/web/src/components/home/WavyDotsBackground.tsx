"use client";

import { useEffect, useRef, useState } from "react";
import {
  Scene,
  PerspectiveCamera,
  WebGLRenderer,
  BufferGeometry,
  Float32BufferAttribute,
  CanvasTexture,
  PointsMaterial,
  Points,
} from "three";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

const GRAIN_OVERLAY_STYLE = {
  position: "absolute" as const,
  top: 0,
  left: 0,
  width: "100%",
  height: "100%",
  pointerEvents: "none" as const,
  zIndex: 1,
  opacity: 0.15,
  mixBlendMode: "overlay" as const,
  backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 400 400' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='2.5' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
};

export function WavyDotsBackground() {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [isMobile, setIsMobile] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const mouseRef = useRef({ x: 0, y: 0 });
  const animationFrameRef = useRef<number>();
  const isAnimationActive = useRef(false);
  const isInViewport = useRef(true);
  const isDocumentVisible = useRef(false);

  // Detect mobile viewport and skip animation entirely
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (isMobile || prefersReducedMotion || !container) return;

    isDocumentVisible.current = document.visibilityState === "visible";

    const scene = new Scene();
    const camera = new PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000,
    );
    camera.position.z = 40;

    let renderer: WebGLRenderer;
    const isMobileViewport = window.innerWidth < 768;
    try {
      renderer = new WebGLRenderer({
        antialias: true,
        alpha: true,
      });
    } catch (error) {
      console.warn('WebGL not available, skipping animation:', error);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobileViewport ? 1.5 : 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const geometry = new BufferGeometry();
    const width = isMobileViewport ? 60 : 150;
    const height = isMobileViewport ? 36 : 90;
    const positions: number[] = [];
    for (let i = 0; i < width; i++) {
      for (let j = 0; j < height; j++) {
        positions.push(i - width / 2);
        positions.push(j - height / 2);
        positions.push(0);
      }
    }
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(positions, 3),
    );

    const canvas = document.createElement("canvas");
    canvas.width = 6;
    canvas.height = 6;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#a78bfa";
      ctx.fillRect(0, 0, 6, 6);
    }
    const texture = new CanvasTexture(canvas);

    const material = new PointsMaterial({
      color: 0xa78bfa,
      size: 0.25,
      transparent: true,
      opacity: 0.7,
      map: texture,
      sizeAttenuation: true,
    });

    const points = new Points(geometry, material);
    scene.add(points);

    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };

    const handleMouseMove = (e: MouseEvent) => {
      mouseRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouseRef.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        isInViewport.current = entry.isIntersecting;
        if (entry.isIntersecting) {
          startAnimation();
        } else {
          stopAnimation();
        }
      },
      { threshold: 0.01 },
    );
    observer.observe(container);

    const handleVisibilityChange = () => {
      isDocumentVisible.current = document.visibilityState === "visible";
      if (isDocumentVisible.current && isInViewport.current) {
        startAnimation();
      } else {
        stopAnimation();
      }
    };

    window.addEventListener("resize", handleResize);
    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const animate = () => {
      if (!isAnimationActive.current) return;

      animationFrameRef.current = requestAnimationFrame(animate);

      if (!isInViewport.current || !isDocumentVisible.current) {
        return;
      }
      const time = performance.now() * 0.001;
      const posArray = points.geometry.attributes.position
        .array as Float32Array;
      for (let i = 0; i < posArray.length; i += 3) {
        const x = posArray[i];
        const y = posArray[i + 1];
        const dx = x - mouseRef.current.x * 25;
        const dy = y - mouseRef.current.y * 25;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const wave = Math.sin(dist / 3 - time * 2) * 3.5;
        const ripple = Math.cos(dist / 4 + time) * 1.5;
        posArray[i + 2] = wave + ripple;
      }
      points.geometry.attributes.position.needsUpdate = true;
      points.rotation.z = time * 0.05;
      renderer.render(scene, camera);
    };

    const startAnimation = () => {
      if (isAnimationActive.current) return;
      isAnimationActive.current = true;
      animationFrameRef.current = requestAnimationFrame(animate);
    };

    const stopAnimation = () => {
      if (animationFrameRef.current != null) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = undefined;
      }
      isAnimationActive.current = false;
    };

    const rect = container.getBoundingClientRect();
    isInViewport.current = rect.bottom > 0 && rect.top < window.innerHeight;
    if (isDocumentVisible.current && isInViewport.current) {
      startAnimation();
    }

    return () => {
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      observer.disconnect();
      stopAnimation();
      if (
        container &&
        renderer.domElement &&
        container.contains(renderer.domElement)
      ) {
        container.removeChild(renderer.domElement);
      }
      geometry.dispose();
      material.dispose();
      texture.dispose();
      renderer.dispose();
    };
  }, [prefersReducedMotion, isMobile]);

  if (isMobile) return null;

  return (
    <>
      <div style={GRAIN_OVERLAY_STYLE} />
      {prefersReducedMotion && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage:
              "radial-gradient(circle at 20% 30%, rgba(167,139,250,0.2), transparent 30%), radial-gradient(circle at 70% 60%, rgba(139,125,216,0.2), transparent 34%)",
            opacity: 0.8,
            pointerEvents: "none",
            zIndex: 0,
          }}
        />
      )}
      {!prefersReducedMotion && (
        <div
          ref={containerRef}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            pointerEvents: "none",
            zIndex: 0,
          }}
        />
      )}
    </>
  );
}
