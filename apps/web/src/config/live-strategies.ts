export type LiveStrategy = {
  id: string;
  name: string;
  address: string;
  asset: "BTC" | "ETH" | "SOL";
  strategy: string;
  timeframe: string;
  network: 42161;
  coingeckoAssetId: "bitcoin" | "ethereum" | "solana";
};

export const LIVE_STRATEGIES: LiveStrategy[] = [
  {
    id: "btc-trend-4h",
    name: "BTC Trend 4H",
    address: "0x0000000000000000000000000000000000000001",
    asset: "BTC",
    strategy: "Trend Following",
    timeframe: "4H",
    network: 42161,
    coingeckoAssetId: "bitcoin",
  },
  {
    id: "sol-trend-1d",
    name: "SOL Trend 1D",
    address: "0x6753bc8bdc68e158cdf44b8467c219ddd2242abe",
    asset: "SOL",
    strategy: "Trend Following",
    timeframe: "1D",
    network: 42161,
    coingeckoAssetId: "solana",
  },
  {
    id: "eth-trend-1d",
    name: "ETH Trend 1D",
    address: "0xbb3401ce5c9669a34ee96fdeb6de65a873478335",
    asset: "ETH",
    strategy: "Trend Following",
    timeframe: "1D",
    network: 42161,
    coingeckoAssetId: "ethereum",
  },
  {
    id: "btc-momentum-1h",
    name: "BTC Momentum 1H",
    address: "0xd5aa51d85a31b041f7c40292546a66ded9249156",
    asset: "BTC",
    strategy: "Momentum",
    timeframe: "1H",
    network: 42161,
    coingeckoAssetId: "bitcoin",
  },
  {
    id: "baseline-marketgod",
    name: "Baseline MarketGod",
    address: "0xe2112f78ccdd01e9e33d353efb6d9cb1aa7fbece",
    asset: "BTC",
    strategy: "MarketGod",
    timeframe: "4H",
    network: 42161,
    coingeckoAssetId: "bitcoin",
  },
];
