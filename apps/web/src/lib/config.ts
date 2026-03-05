const rawApiBase = process.env.NEXT_PUBLIC_API_URL;
const LOCAL_API_BASE = "/api";

const normalizeBase = (value: string) => (value.endsWith("/") ? value.slice(0, -1) : value);
const ensureApiSuffix = (value: string) => (value.endsWith("/api") ? value : `${normalizeBase(value)}/api`);

const isBrowser = typeof window !== "undefined";
const shouldProxy =
  isBrowser || !rawApiBase || rawApiBase.includes("vercel.app") || rawApiBase === "v2-public.vercel.app";

const API_BASE = LOCAL_API_BASE;
const ATLAS_API_BASE = shouldProxy ? LOCAL_API_BASE : ensureApiSuffix(rawApiBase!);

export { API_BASE, ATLAS_API_BASE };
