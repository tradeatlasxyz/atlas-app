export type StrategyStatus = "active" | "unfunded" | "error";

export const calculateNetDepositsUsd = (depositsUsd: number, withdrawalsUsd: number): number => {
  return depositsUsd - withdrawalsUsd;
};

export const calculatePnlUsd = (tvlUsd: number, netDepositsUsd: number): number => {
  return tvlUsd - netDepositsUsd;
};

export const calculateLifetimeNavReturnPct = (startSharePrice?: number | null, currentSharePrice?: number | null): number | null => {
  if (
    startSharePrice === null ||
    startSharePrice === undefined ||
    currentSharePrice === null ||
    currentSharePrice === undefined ||
    startSharePrice <= 0
  ) {
    return null;
  }
  return ((currentSharePrice - startSharePrice) / startSharePrice) * 100;
};

export const calculateAlphaVsBenchmarkPct = (
  strategyReturnPct?: number | null,
  benchmarkReturnPct?: number | null,
): number | null => {
  if (
    strategyReturnPct === null ||
    strategyReturnPct === undefined ||
    benchmarkReturnPct === null ||
    benchmarkReturnPct === undefined
  ) {
    return null;
  }
  return strategyReturnPct - benchmarkReturnPct;
};

export const resolveStrategyStatus = (params: {
  totalSupply: number;
  depositsCount: number;
  hasError?: boolean;
}): StrategyStatus => {
  if (params.hasError) return "error";
  if (params.totalSupply <= 0 && params.depositsCount === 0) return "unfunded";
  return "active";
};
