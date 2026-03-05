import axios from "axios";
import { getFromCache, setInCache } from "@/lib/cache";

type BenchmarkRangeResult = {
  fromPriceUsd: number | null;
  toPriceUsd: number | null;
  returnPct: number | null;
  available: boolean;
};

type CoinGeckoRangeResponse = {
  prices?: Array<[number, number]>;
};

const BENCHMARK_CACHE_TTL_MS = 5 * 60 * 1000;

const pickClosestPrice = (prices: Array<[number, number]>, targetMs: number): number | null => {
  if (!prices.length) return null;
  let closest: [number, number] | null = null;
  let minDiff = Number.POSITIVE_INFINITY;

  for (const point of prices) {
    const diff = Math.abs(point[0] - targetMs);
    if (diff < minDiff) {
      minDiff = diff;
      closest = point;
    }
  }

  return closest ? closest[1] : null;
};

export const getBenchmarkReturnPct = async (
  coingeckoAssetId: string,
  fromTimestampMs: number,
  toTimestampMs: number,
): Promise<BenchmarkRangeResult> => {
  if (!coingeckoAssetId || fromTimestampMs <= 0 || toTimestampMs <= fromTimestampMs) {
    return {
      fromPriceUsd: null,
      toPriceUsd: null,
      returnPct: null,
      available: false,
    };
  }

  const cacheKey = `benchmark:${coingeckoAssetId}:${Math.floor(fromTimestampMs / 60000)}:${Math.floor(toTimestampMs / 60000)}`;
  const cached = getFromCache<BenchmarkRangeResult>(cacheKey);
  if (cached) return cached;

  try {
    const fromSec = Math.floor(fromTimestampMs / 1000);
    const toSec = Math.floor(toTimestampMs / 1000);
    const url = `https://api.coingecko.com/api/v3/coins/${coingeckoAssetId}/market_chart/range`;

    const response = await axios.get<CoinGeckoRangeResponse>(url, {
      params: {
        vs_currency: "usd",
        from: fromSec,
        to: toSec,
      },
      timeout: 10_000,
    });

    const prices = response.data?.prices || [];
    const fromPriceUsd = pickClosestPrice(prices, fromTimestampMs);
    const toPriceUsd = pickClosestPrice(prices, toTimestampMs);

    const returnPct =
      fromPriceUsd && fromPriceUsd > 0 && toPriceUsd
        ? ((toPriceUsd - fromPriceUsd) / fromPriceUsd) * 100
        : null;

    const result: BenchmarkRangeResult = {
      fromPriceUsd,
      toPriceUsd,
      returnPct,
      available: returnPct !== null,
    };

    setInCache(cacheKey, result, BENCHMARK_CACHE_TTL_MS);
    return result;
  } catch {
    const fallback: BenchmarkRangeResult = {
      fromPriceUsd: null,
      toPriceUsd: null,
      returnPct: null,
      available: false,
    };
    setInCache(cacheKey, fallback, 30_000);
    return fallback;
  }
};
