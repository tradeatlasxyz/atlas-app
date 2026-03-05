"use client";

interface LiveBadgeProps {
  size?: "sm" | "md" | "lg";
  showPulse?: boolean;
}

export function LiveBadge({ size = "md", showPulse = true }: LiveBadgeProps) {
  const sizeClasses = {
    sm: "px-2 py-0.5 text-xs",
    md: "px-3 py-1 text-sm",
    lg: "px-4 py-1.5 text-base",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-accent/15 text-foreground font-medium ${sizeClasses[size]}`}
    >
      {showPulse && (
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-accent" />
        </span>
      )}
      Live
    </span>
  );
}
