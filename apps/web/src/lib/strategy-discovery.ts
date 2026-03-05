import { atlasApi, requestAtlas } from "./atlas-api";

export type StrategyDiscovery = {
  id: string;
  name: string;
  strategyType: string;
  asset: string;
  timeframe: string;
  leverageRange: string;
  winRate: number;
  sharpe: number;
  maxDrawdown: number;
  premiumMetrics?: {
    totalReturn?: number;
    tradeCount?: number;
    profitFactor?: number;
  };
  discoveredAt: string;
  featured?: boolean;
  passedCuration?: boolean;
  status: "preview" | "deployable" | "deployed";
  vaultAddress?: string;
};

const VALID_STATUSES = ["preview", "deployable", "deployed"] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const toString = (value: unknown): string | null => {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
};

const toNumber = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const toInt = (value: unknown): number | null => {
  const num = toNumber(value);
  if (num === null) return null;
  return Number.isFinite(num) ? Math.trunc(num) : null;
};

export const normalizeStrategyDiscovery = (value: unknown): StrategyDiscovery | null => {
  if (!isRecord(value)) return null;

  const id = toString(value.id);
  const name = toString(value.name);
  const strategyType = toString(value.strategyType ?? value.type);
  const asset = toString(value.asset);
  const timeframe = toString(value.timeframe);
  const leverageRange = toString(value.leverageRange ?? value.leverage) ?? "N/A";
  const winRate = toNumber(value.winRate);
  const sharpe = toNumber(value.sharpe);
  const maxDrawdown = toNumber(value.maxDrawdown);
  const totalReturnRaw = toNumber(value.totalReturn ?? value.total_return);
  const tradeCount = toInt(value.tradeCount ?? value.trade_count);
  const profitFactor = toNumber(value.profitFactor ?? value.profit_factor);
  const discoveredAt = toString(value.discoveredAt ?? value.discovered_at ?? value.createdAt);
  const status = toString(value.status);
  const passedCurationValue =
    typeof value.passedCuration === "boolean"
      ? value.passedCuration
      : typeof value.passed_curation === "boolean"
        ? value.passed_curation
        : undefined;

  if (!id || !name || !strategyType || !asset || !timeframe || !discoveredAt) return null;
  if (winRate === null || sharpe === null || maxDrawdown === null) return null;
  if (!status || !VALID_STATUSES.includes(status as StrategyDiscovery["status"])) return null;

  const featured = typeof value.featured === "boolean" ? value.featured : undefined;
  const passedCuration =
    typeof passedCurationValue === "boolean"
      ? passedCurationValue
      : status === "deployable" || status === "deployed";
  const vaultAddress = typeof value.vaultAddress === "string" ? value.vaultAddress : undefined;

  const totalReturn =
    totalReturnRaw === null
      ? undefined
      : totalReturnRaw > 1.2
        ? totalReturnRaw / 100
        : totalReturnRaw;
  const hasPremiumMetrics =
    totalReturn !== undefined || tradeCount !== null || profitFactor !== null;
  const premiumMetrics = hasPremiumMetrics
    ? {
        totalReturn,
        tradeCount: tradeCount ?? undefined,
        profitFactor: profitFactor ?? undefined,
      }
    : undefined;

  return {
    id,
    name,
    strategyType,
    asset,
    timeframe,
    leverageRange,
    winRate,
    sharpe,
    maxDrawdown,
    premiumMetrics,
    discoveredAt,
    featured,
    passedCuration,
    status: status as StrategyDiscovery["status"],
    vaultAddress,
  };
};

export const parseStrategyDiscoveryResponse = (
  data: unknown,
  fallback: { page: number; limit: number }
): StrategyDiscoveryResponse => {
  if (!isRecord(data)) {
    return { strategies: [], total: 0, page: fallback.page, limit: fallback.limit };
  }

  const rawItems = Array.isArray(data.strategies)
    ? data.strategies
    : Array.isArray(data.items)
      ? data.items
      : [];

  const strategies = rawItems
    .map((item) => normalizeStrategyDiscovery(item))
    .filter((item): item is StrategyDiscovery => item !== null);

  const total = toNumber(data.total) ?? strategies.length;

  return {
    strategies,
    total,
    page: fallback.page,
    limit: fallback.limit,
  };
};

export type StrategyDiscoveryResponse = {
  strategies: StrategyDiscovery[];
  total: number;
  page: number;
  limit: number;
};

export async function fetchStrategyDiscoveries({
  page = 1,
  limit = 6,
  asset,
  timeframe,
  strategyType,
  status,
  passedCuration,
  featured,
  sort,
}: {
  page?: number;
  limit?: number;
  asset?: string;
  timeframe?: string;
  strategyType?: string;
  status?: string;
  passedCuration?: boolean;
  featured?: boolean;
  sort?: string;
}): Promise<StrategyDiscoveryResponse> {
  const data = await requestAtlas(
    atlasApi.get("/strategies/discoveries", {
      params: {
        page,
        limit,
        asset,
        timeframe,
        strategyType,
        status,
        passedCuration,
        featured,
        sort,
      },
    }),
  );
  return parseStrategyDiscoveryResponse(data, { page, limit });
}
