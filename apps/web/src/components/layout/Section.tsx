import { ReactNode } from "react";
import { cn } from "@/lib/cn";

type SectionSize = "default" | "dense";

interface SectionProps extends React.ComponentPropsWithoutRef<"section"> {
  children: ReactNode;
  size?: SectionSize;
}

export function Section({ children, className, size = "default", ...props }: SectionProps) {
  const padding = size === "dense" ? "py-12 md:py-16" : "py-14 md:py-20";
  return (
    <section className={cn(padding, className)} {...props}>
      {children}
    </section>
  );
}

