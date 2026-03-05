"use client";

import { useEffect, useState } from "react";

export const useHasPremiumAccess = (): boolean => {
  const [hasAccess, setHasAccess] = useState(false);

  useEffect(() => {
    setHasAccess(process.env.NEXT_PUBLIC_PREMIUM_ACCESS === "1");
  }, []);

  return hasAccess;
};
