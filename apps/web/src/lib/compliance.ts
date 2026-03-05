const DEFAULT_RESTRICTED_COUNTRIES = [
  "US", // United States
  "IR", // Iran
  "KP", // North Korea
  "SY", // Syria
  "CU", // Cuba
  "RU", // Russia
  "BY", // Belarus
  "MM", // Myanmar
  "SD", // Sudan
  "SS", // South Sudan
  "VE", // Venezuela
] as const;

const parseCountryList = (value?: string | null): Set<string> => {
  if (!value) return new Set(DEFAULT_RESTRICTED_COUNTRIES);
  return new Set(
    value
      .split(",")
      .map((item) => item.trim().toUpperCase())
      .filter(Boolean)
  );
};

const restrictedCountries = parseCountryList(process.env.NEXT_PUBLIC_RESTRICTED_COUNTRIES);

const getCountryFromHeaders = (headers: Headers): string | null => {
  const raw =
    headers.get("x-vercel-ip-country") ||
    headers.get("cf-ipcountry") ||
    headers.get("x-country-code") ||
    headers.get("x-country");

  if (!raw) return null;
  const value = raw.trim().toUpperCase();
  return value.length === 2 ? value : null;
};

export const evaluateJurisdiction = (headers: Headers) => {
  const countryCode = getCountryFromHeaders(headers);
  const isRestricted = countryCode ? restrictedCountries.has(countryCode) : false;

  return {
    countryCode,
    isRestricted,
  };
};

export const restrictedJurisdictions = Array.from(restrictedCountries).sort();
