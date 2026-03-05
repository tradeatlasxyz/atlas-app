"use client";

import { useEffect, useRef, useState } from "react";
import { ResponsiveContainer } from "recharts";

type DebouncedResponsiveContainerProps = {
  height: number;
  debounceMs?: number;
  className?: string;
  children: React.ReactNode;
};

export function DebouncedResponsiveContainer({
  height,
  debounceMs = 150,
  className,
  children,
}: DebouncedResponsiveContainerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const resizeTimerRef = useRef<number>();
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;

    const commitSize = (nextWidth: number) => {
      setWidth((prev) => (Math.abs(prev - nextWidth) < 2 ? prev : nextWidth));
    };

    const observer = new ResizeObserver(([entry]) => {
      const nextWidth = Math.floor(entry.contentRect.width);
      window.clearTimeout(resizeTimerRef.current);
      resizeTimerRef.current = window.setTimeout(() => {
        commitSize(nextWidth);
      }, debounceMs);
    });

    observer.observe(node);
    commitSize(Math.floor(node.getBoundingClientRect().width));

    return () => {
      observer.disconnect();
      window.clearTimeout(resizeTimerRef.current);
    };
  }, [debounceMs]);

  return (
    <div ref={containerRef} className={className} style={{ height }}>
      {width > 0 && (
        <ResponsiveContainer width={width} height={height}>
          {children}
        </ResponsiveContainer>
      )}
    </div>
  );
}
