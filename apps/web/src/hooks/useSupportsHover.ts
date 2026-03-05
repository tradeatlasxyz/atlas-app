import { useEffect, useState } from "react";

export function useSupportsHover() {
  const [supportsHover, setSupportsHover] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) {
      return;
    }

    const mediaQuery = window.matchMedia("(hover: hover) and (pointer: fine)");

    const updateSupport = () => {
      setSupportsHover(mediaQuery.matches);
    };

    updateSupport();

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener("change", updateSupport);
      return () => {
        mediaQuery.removeEventListener("change", updateSupport);
      };
    }

    mediaQuery.addListener(updateSupport);
    return () => {
      mediaQuery.removeListener(updateSupport);
    };
  }, []);

  return supportsHover;
}
