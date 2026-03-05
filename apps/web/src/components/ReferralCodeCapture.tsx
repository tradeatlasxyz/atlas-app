"use client";

import { useEffect } from "react";
import { storeReferralCode } from "@/lib/referral";

const REFERRAL_QUERY_KEYS = ["ref", "referral", "referralCode"] as const;

export function ReferralCodeCapture() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const url = new URL(window.location.href);
    let capturedValue: string | null = null;
    let foundQueryParam = false;

    for (const key of REFERRAL_QUERY_KEYS) {
      const value = url.searchParams.get(key);
      if (!value) continue;
      foundQueryParam = true;
      if (!capturedValue) {
        capturedValue = value;
      }
      url.searchParams.delete(key);
    }

    if (!foundQueryParam) {
      return;
    }

    if (capturedValue) {
      storeReferralCode(capturedValue);
    }

    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState({}, "", nextUrl);
    }
  }, []);

  return null;
}
