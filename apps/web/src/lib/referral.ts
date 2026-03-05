import { hexToString, stringToHex } from "viem";

export const REFERRAL_STORAGE_KEYS = ["atlas_referral_code_bytes32", "atlas_referral_code", "atlas.referral.code"] as const;
export const REFERRAL_CODE_UPDATED_EVENT = "atlas-referral-code-updated";
export const ZERO_BYTES32 = `0x${"0".repeat(64)}` as const;

const REFERRAL_CODE_REGEX = /^[A-Za-z0-9_]{1,20}$/;

export const isValidBytes32 = (value: string | null | undefined): value is `0x${string}` => {
  return !!value && /^0x[0-9a-fA-F]{64}$/.test(value);
};

export const encodeReferralCode = (value: string | null | undefined): `0x${string}` | null => {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (isValidBytes32(trimmed)) {
    return trimmed.toLowerCase() as `0x${string}`;
  }

  if (!REFERRAL_CODE_REGEX.test(trimmed)) {
    return null;
  }

  try {
    return stringToHex(trimmed, { size: 32 });
  } catch {
    return null;
  }
};

export const decodeReferralCode = (value: string | null | undefined): string | null => {
  if (!isValidBytes32(value) || value.toLowerCase() === ZERO_BYTES32) {
    return null;
  }

  try {
    return hexToString(value as `0x${string}`, { size: 32 }).replace(/\0+$/g, "");
  } catch {
    return null;
  }
};

export const getStoredReferralCode = (): `0x${string}` | null => {
  if (typeof window === "undefined") return null;

  for (const key of REFERRAL_STORAGE_KEYS) {
    const value = window.localStorage.getItem(key);
    const encoded = encodeReferralCode(value);
    if (encoded) {
      return encoded;
    }
  }

  return null;
};

export const dispatchReferralCodeUpdated = (code: `0x${string}` | null) => {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(REFERRAL_CODE_UPDATED_EVENT, { detail: { code } }));
};

export const storeReferralCode = (value: string | null | undefined): `0x${string}` | null => {
  if (typeof window === "undefined") return null;
  const encoded = encodeReferralCode(value);
  if (!encoded) return null;

  for (const key of REFERRAL_STORAGE_KEYS) {
    window.localStorage.setItem(key, encoded);
  }
  dispatchReferralCodeUpdated(encoded);
  return encoded;
};

export const clearStoredReferralCode = () => {
  if (typeof window === "undefined") return;
  for (const key of REFERRAL_STORAGE_KEYS) {
    window.localStorage.removeItem(key);
  }
  dispatchReferralCodeUpdated(null);
};

export const subscribeReferralCodeUpdates = (listener: (code: `0x${string}` | null) => void): (() => void) => {
  if (typeof window === "undefined") {
    return () => {};
  }

  const handleStorage = (event: StorageEvent) => {
    if (!event.key || REFERRAL_STORAGE_KEYS.includes(event.key as (typeof REFERRAL_STORAGE_KEYS)[number])) {
      listener(getStoredReferralCode());
    }
  };

  const handleCustom = (event: Event) => {
    const customEvent = event as CustomEvent<{ code?: `0x${string}` | null }>;
    listener(customEvent.detail?.code ?? getStoredReferralCode());
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener(REFERRAL_CODE_UPDATED_EVENT, handleCustom as EventListener);

  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(REFERRAL_CODE_UPDATED_EVENT, handleCustom as EventListener);
  };
};
