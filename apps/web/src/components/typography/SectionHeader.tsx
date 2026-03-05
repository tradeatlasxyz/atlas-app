import { ReactNode } from "react";
import { cn } from "@/lib/cn";

type HeaderAlign = "center" | "left";
type HeaderSize = "default" | "sm";
type HeaderSpacing = "default" | "tight" | "none";

interface SectionHeaderProps {
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  align?: HeaderAlign;
  actions?: ReactNode;
  size?: HeaderSize;
  spacing?: HeaderSpacing;
  className?: string;
}

function EyebrowBadge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-block px-4 py-1.5 rounded-full bg-accent/10 text-accent text-sm font-medium">
      {children}
    </span>
  );
}

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  align = "center",
  actions,
  size = "default",
  spacing = "default",
  className,
}: SectionHeaderProps) {
  const titleClasses =
    size === "sm"
      ? "text-2xl md:text-3xl lg:text-4xl"
      : "text-3xl md:text-4xl lg:text-5xl";
  const wrapperSpacing =
    spacing === "none" ? "" : spacing === "tight" ? "mb-6 md:mb-8" : "mb-10 md:mb-12";
  const isCentered = align === "center";

  return (
    <div
      className={cn(
        wrapperSpacing,
        actions ? "flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6" : "",
        isCentered ? "text-center" : "",
        className,
      )}
    >
      <div className={cn(isCentered ? "mx-auto" : "", "max-w-3xl")}>
        {eyebrow ? (
          <div className={cn(isCentered ? "flex justify-center" : "", "mb-4")}>
            {typeof eyebrow === "string" ? <EyebrowBadge>{eyebrow}</EyebrowBadge> : eyebrow}
          </div>
        ) : null}

        <h2 className={cn(titleClasses, "font-display font-light tracking-tight leading-[1.05] mb-4")}>
          {title}
        </h2>

        {subtitle ? (
          <p className={cn("text-muted text-lg leading-relaxed", isCentered ? "mx-auto max-w-2xl" : "max-w-2xl")}>
            {subtitle}
          </p>
        ) : null}
      </div>

      {actions ? <div className={cn(isCentered ? "mx-auto" : "")}>{actions}</div> : null}
    </div>
  );
}

