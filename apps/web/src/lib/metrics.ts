import axios from "axios";
import { API_BASE } from "./config";
import { isAtlasApiError, atlasApi, requestAtlas } from "./atlas-api";
import { getFallbackInvestorReport } from "./investor-report-fallback";

export type PoolMetrics = {
  tvl: number;
  sharePrice?: number;
  returns24h: number;
  returns1w: number;
  returns1m: number;
  maxDrawdown?: number;
  riskScore: number;
  aiScore?: number;
  trader: string;
  manager: string;
  performanceFee: number;
  managementFee?: number;
  entryFee?: number;
  exitFee?: number;
  exitCooldown: number;
  historicalDataPoints?: number;
  sortinoRatio?: number;
  downsideVolatility?: number;
};

export type HistoryPoint = {
  timestamp: number;
  sharePrice: number;
  tvl: number;
};

export type PoolHistoryPayload = {
  history: HistoryPoint[];
  dataPointsFromEvents?: number;
  hasSyntheticData?: boolean;
  interpolationMode?: "event-interpolated" | "none";
};

export type LiveTradeResult = "win" | "loss" | "open" | null;

export type LiveTrade = {
  id: number;
  tradeNum: number;
  timestamp: string;
  side: "long" | "short";
  asset: string;
  size: number | null;
  entryPrice: number;
  exitPrice: number | null;
  exitTimestamp: string | null;
  pnl: number | null;
  pnlPct: number | null;
  result: LiveTradeResult;
  txHash: string | null;
};

export type TradeHistoryMeta = {
  vaultAddress: string;
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
};

export type TradeHistoryResponse = {
  trades: LiveTrade[];
  meta: TradeHistoryMeta;
};

export type LivePerformance = {
  vaultAddress: string;
  totalTrades: number;
  closedTrades: number;
  openTrades: number;
  winRate: number | null;
  profitFactor: number | null;
  avgTradeDurationHours: number | null;
  realizedPnlUsd: number | null;
  unrealizedPnlUsd: number | null;
  totalPnlUsd: number | null;
  sharpe: number | null;
  snapshotCount: number;
  firstTradeAt: string | null;
  lastTradeAt: string | null;
  dataQuality: {
    hasClosedTrades?: boolean;
    hasSnapshots?: boolean;
    sharpeDataPoints?: number;
    sharpeAvailable?: boolean;
  };
};

export type VaultPosition = {
  marketId: string;
  asset: string;
  direction: "long" | "short";
  size: number;
  sizeUsd: number | null;
  entryPrice: number;
  currentPrice: number;
  unrealizedPnl: number;
  unrealizedPnlPct: number | null;
  leverage: number;
  liquidationPrice: number | null;
};

export type VaultPositionsResponse = {
  vaultAddress: string;
  positions: VaultPosition[];
  totalUnrealizedPnl: number;
  snapshotAt: string | null;
  isFlat: boolean;
};

export type StrategySignal = {
  id: number;
  timestamp: string;
  asset: string;
  timeframe: string;
  direction: -1 | 0 | 1;
  directionLabel: "LONG" | "SHORT" | "NEUTRAL";
  confidence: number | null;
  sizePct: number | null;
  reason: string | null;
  currentPrice: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
};

export type SignalLogMeta = {
  vaultAddress: string;
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
};

export type SignalLogResponse = {
  data: StrategySignal[];
  meta: SignalLogMeta;
};

export type VaultHealth = {
  vaultAddress: string;
  circuitBreakerTripped: boolean;
  consecutiveFailures: number;
  trippedAt: string | null;
  cooldownRemainingSeconds: number | null;
  circuitBreakerThreshold: number;
  circuitBreakerCooldown: number;
  lastSuccessfulTradeAt: string | null;
  lastFailedTradeAt: string | null;
  lastErrorMessage: string | null;
  lastCheckedAt: string | null;
  status: "healthy" | "degraded" | "paused";
};

export type InvestorReport = {
  winRate?: number;
  totalReturn?: number;
  sharpe?: number;
  maxDrawdown?: number;
  tradeCount?: number;
  profitFactor?: number;
  leverage?: number;
  strategyType?: string;
  timeframe?: string;
  asset?: string;
  description?: string;
  reportUrl?: string;
};

export type InvestorReportResponse = {
  report: InvestorReport | null;
  isFallback: boolean;
};

const pickNumber = (...values: unknown[]) => {
  for (const value of values) {
    if (value === null || value === undefined) continue;
    const num = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
    if (Number.isFinite(num)) return num;
  }
  return undefined;
};

const pickString = (...values: unknown[]) => {
  for (const value of values) {
    if (typeof value !== "string") continue;
    const trimmed = value.trim();
    if (trimmed) return trimmed;
  }
  return undefined;
};

const INDICATOR_TERMS = [
  /\bRSI\b/gi,
  /\bBollinger\b/gi,
  /\bMACD\b/gi,
  /\bEMA\b/gi,
  /\bSMA\b/gi,
  /\bVWAP\b/gi,
  /\bATR\b/gi,
  /\bStochastic\b/gi,
  /moving average/gi,
];

const stripIndicatorTerms = (value: string) => {
  let cleaned = value;
  for (const term of INDICATOR_TERMS) {
    cleaned = cleaned.replace(term, "");
  }
  return cleaned;
};

export const sanitizeInvestorReportDescription = (value?: string) => {
  if (!value) return undefined;
  const withoutTags = value.replace(/<[^>]*>/g, " ");
  const withoutIndicators = stripIndicatorTerms(withoutTags);
  const collapsed = withoutIndicators.replace(/\s+/g, " ").trim();
  return collapsed || undefined;
};

const sanitizeReportUrl = (value?: string) => {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith("/")) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return undefined;
};

export const normalizeInvestorReport = (report: unknown): InvestorReport | null => {
  if (!report || typeof report !== "object") return null;
  const raw = report as Record<string, unknown>;
  const normalized: InvestorReport = {
    winRate: pickNumber(raw.winRate, raw.win_rate),
    totalReturn: pickNumber(raw.totalReturn, raw.total_return),
    sharpe: pickNumber(raw.sharpe, raw.sharpe_ratio, raw.sharpeRatio),
    maxDrawdown: pickNumber(raw.maxDrawdown, raw.max_drawdown),
    tradeCount: pickNumber(raw.tradeCount, raw.trade_count),
    profitFactor: pickNumber(raw.profitFactor, raw.profit_factor),
    leverage: pickNumber(raw.leverage),
    strategyType: pickString(raw.strategyType, raw.strategy_type),
    timeframe: pickString(raw.timeframe),
    asset: pickString(raw.asset),
    description: sanitizeInvestorReportDescription(pickString(raw.description)),
    reportUrl: sanitizeReportUrl(pickString(raw.reportUrl, raw.report_url)),
  };
  const hasValue = Object.values(normalized).some((value) => value !== undefined);
  return hasValue ? normalized : null;
};

export type UserDeposit = {
  pool: string;
  name: string;
  symbol: string;
  balance: string;
  sharePrice: number;
  value: number;
  costBasis?: number;
  totalDeposited?: number;
  totalWithdrawn?: number;
  pnl: number;
  pnlPercent?: number;
};

export type ProtocolStats = {
  totalTvl: number;
  vaultCount: number;
  managerCount: number;
  totalFees: number;
  networks: Array<{
    network: string;
    tvl: number;
    vaults: number;
    managers: number;
    fees: number;
  }>;
  meta?: {
    status?: string;
    cached?: boolean;
    stale?: boolean;
    totalPools?: number;
    processedPools?: number;
    isPartialSample?: boolean;
    coverageRatio?: number;
    message?: string;
  };
};

export const fetchPoolMetrics = async (poolAddress: string, network?: string): Promise<PoolMetrics> => {
  const res = await axios.get(`${API_BASE}/pool/${poolAddress}/metrics`, {
    params: network ? { network } : {},
  });
  return res.data.metrics;
};

export const fetchPoolHistoryWithMeta = async (poolAddress: string, network?: string): Promise<PoolHistoryPayload> => {
  const data = await requestAtlas(
    atlasApi.get(`/pool/${poolAddress}/history`, {
      params: network ? { network } : {},
    })
  );

  if (Array.isArray((data as any)?.history)) {
    return {
      history: (data as any).history,
      dataPointsFromEvents: (data as any).dataPointsFromEvents,
      hasSyntheticData: Boolean((data as any).hasSyntheticData),
      interpolationMode: (data as any).interpolationMode,
    };
  }
  if (Array.isArray((data as any)?.data)) {
    return { history: (data as any).data };
  }
  return { history: [] };
};

export const fetchPoolHistory = async (poolAddress: string, network?: string): Promise<HistoryPoint[]> => {
  const payload = await fetchPoolHistoryWithMeta(poolAddress, network);
  return payload.history;
};

export const fetchPoolTrades = async (
  poolAddress: string,
  network?: string,
): Promise<TradeHistoryResponse> => {
  const res = await axios.get(`${API_BASE}/pool/${poolAddress}/trades`, {
    params: network ? { network } : {},
  });
  return {
    trades: res.data.trades ?? [],
    meta: res.data.meta ?? {
      vaultAddress: poolAddress.toLowerCase(),
      page: 1,
      limit: (res.data.trades ?? []).length,
      total: (res.data.trades ?? []).length,
      hasMore: false,
    },
  };
};

export const fetchLivePerformance = async (
  poolAddress: string,
  network?: string,
): Promise<LivePerformance> => {
  const res = await axios.get(`${API_BASE}/pool/${poolAddress}/live-performance`, {
    params: network ? { network } : {},
  });
  return res.data;
};

export const fetchVaultPositions = async (
  poolAddress: string,
  network?: string,
): Promise<VaultPositionsResponse> => {
  const res = await axios.get(`${API_BASE}/pool/${poolAddress}/positions`, {
    params: network ? { network } : {},
  });
  return res.data;
};

export const fetchSignalLog = async (
  poolAddress: string,
  page: number = 1,
  limit: number = 20,
  network?: string,
): Promise<SignalLogResponse> => {
  const res = await axios.get(`${API_BASE}/pool/${poolAddress}/signals`, {
    params: {
      page,
      limit,
      ...(network ? { network } : {}),
    },
  });
  return res.data;
};

export const fetchVaultHealth = async (
  poolAddress: string,
  network?: string,
  signer?: string,
  signature?: string,
): Promise<VaultHealth> => {
  if (!signer || !signature) {
    throw new Error("Health endpoint requires signer and signature");
  }
  const res = await axios.get(`${API_BASE}/pool/${poolAddress}/health`, {
    params: {
      signer,
      signature,
      ...(network ? { network } : {}),
    },
  });
  return res.data;
};

export const fetchInvestorReport = async (poolAddress: string): Promise<InvestorReportResponse> => {
  try {
    const data = await requestAtlas(
      atlasApi.get(`/pool/${poolAddress}/investor-report`, { timeout: 8000 })
    );
    const report = (data as any)?.report ?? data ?? null;
    const normalized = normalizeInvestorReport(report);
    return {
      report: normalized,
      isFallback: Boolean((data as any)?.fallback),
    };
  } catch (err) {
    if (isAtlasApiError(err) && err.status === 404) {
      return { report: getFallbackInvestorReport(poolAddress), isFallback: true };
    }
    return { report: getFallbackInvestorReport(poolAddress), isFallback: true };
  }
};

export const fetchUserDeposits = async (userAddress: string, network?: string): Promise<UserDeposit[]> => {
  const res = await axios.get(`${API_BASE}/user/${userAddress}/deposits`, {
    params: network ? { network } : {},
  });
  return res.data.deposits;
};

export const fetchProtocolStats = async (network?: string): Promise<ProtocolStats> => {
  const res = await axios.get(`${API_BASE}/stats`, {
    params: network ? { network } : {},
  });
  return {
    ...res.data.stats,
    meta: {
      status: res.data.status,
      cached: res.data.cached,
      stale: res.data.stale,
      totalPools: res.data.totalPools,
      processedPools: res.data.processedPools,
      isPartialSample: res.data.isPartialSample,
      coverageRatio: res.data.coverageRatio,
      message: res.data.message,
    },
  };
};

// === New fetch functions for pool detail tabs ===

export type Depositor = {
  address: string;
  balance: string;
  balanceFormatted: number;
  valueUsd: number;
  label?: string;
};

export type DepositEvent = {
  txHash: string;
  blockNumber: number;
  timestamp: number;
  investor: string;
  assetDeposited: string;
  amountDeposited: string;
  valueDeposited: number;
  fundTokensReceived: string;
};

export type WithdrawalEvent = {
  txHash: string;
  blockNumber: number;
  timestamp: number;
  investor: string;
  valueWithdrawn: number;
  fundTokensWithdrawn: string;
};

export type ActivityType = "Deposit" | "Withdrawal" | "Trade";

export type ActivityEvent = {
  type: ActivityType;
  txHash: string;
  blockNumber: number;
  timestamp: number;
  actor: string;
  outgoing?: {
    asset: string;
    amount: string;
    valueUsd?: number;
  };
  incoming?: {
    asset: string;
    amount: string;
    valueUsd?: number;
  };
};

export const fetchPoolDepositors = async (
  poolAddress: string,
  network?: string
): Promise<{ totalDepositors: number; depositors: Depositor[] }> => {
  const res = await axios.get(`${API_BASE}/pool/${poolAddress}/depositors`, {
    params: network ? { network } : {},
  });
  return { totalDepositors: res.data.totalDepositors, depositors: res.data.depositors };
};

export const fetchPoolDeposits = async (
  poolAddress: string,
  minValue?: number,
  network?: string
): Promise<{ totalDeposits: number; deposits: DepositEvent[] }> => {
  const res = await axios.get(`${API_BASE}/pool/${poolAddress}/deposits`, {
    params: {
      ...(minValue ? { minValue } : {}),
      ...(network ? { network } : {}),
    },
  });
  return { totalDeposits: res.data.totalDeposits, deposits: res.data.deposits };
};

export const fetchPoolWithdrawals = async (
  poolAddress: string,
  minValue?: number,
  network?: string
): Promise<{ totalWithdrawals: number; withdrawals: WithdrawalEvent[] }> => {
  const res = await axios.get(`${API_BASE}/pool/${poolAddress}/withdrawals`, {
    params: {
      ...(minValue ? { minValue } : {}),
      ...(network ? { network } : {}),
    },
  });
  return { totalWithdrawals: res.data.totalWithdrawals, withdrawals: res.data.withdrawals };
};

export const fetchPoolActivity = async (
  poolAddress: string,
  type?: ActivityType,
  network?: string
): Promise<{ totalRecords: number; activities: ActivityEvent[] }> => {
  const res = await axios.get(`${API_BASE}/pool/${poolAddress}/activity`, {
    params: {
      ...(type ? { type } : {}),
      ...(network ? { network } : {}),
    },
  });
  return { totalRecords: res.data.totalRecords, activities: res.data.activities };
};
