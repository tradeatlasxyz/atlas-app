const rawUpstreamBase = process.env.ALGO_ENGINE_API_URL ?? process.env.NEXT_PUBLIC_API_URL;
const rawAtlasBase = process.env.NEXT_PUBLIC_API_URL;

const normalizeBase = (value: string) => (value.endsWith("/") ? value.slice(0, -1) : value);
const stripApiSuffix = (value: string) => (value.endsWith("/api") ? value.slice(0, -4) : value);

const ensureApiSuffix = (value: string) => (value.endsWith("/api") ? value : `${normalizeBase(value)}/api`);

export const getUpstreamApiBase = (): string | null => {
  if (!rawUpstreamBase) return null;
  // Guard against accidental relative paths like "/api"
  if (rawUpstreamBase.startsWith("/")) return null;
  return ensureApiSuffix(rawUpstreamBase);
};

export const getAtlasApiBase = (): string | null => {
  if (!rawAtlasBase) return null;
  if (rawAtlasBase.startsWith("/")) return null;
  return ensureApiSuffix(rawAtlasBase);
};

export const getUpstreamApiRoot = (): string | null => {
  if (!rawUpstreamBase) return null;
  if (rawUpstreamBase.startsWith("/")) return null;
  return stripApiSuffix(normalizeBase(rawUpstreamBase));
};
