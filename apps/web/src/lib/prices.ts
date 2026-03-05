import axios from "axios";
import { baseConfig } from "@/config/base";
import { arbitrumConfig } from "@/config/arbitrum";
import { defaultNetwork } from "@/config/networks";

const PLATFORM_BY_CHAIN: Record<number, string> = {
  [baseConfig.chainId]: "base",
  [arbitrumConfig.chainId]: "arbitrum-one",
};

const cache = new Map<string, number>();

const buildAssetMap = (assets: typeof baseConfig.assets) => {
  return new Map(assets.map((asset) => [asset.address.toLowerCase(), asset]));
};

const assetMetaByChain = new Map<number, Map<string, typeof baseConfig.assets[number]>>([
  [baseConfig.chainId, buildAssetMap(baseConfig.assets)],
  [arbitrumConfig.chainId, buildAssetMap(arbitrumConfig.assets)],
]);

export const fetchPriceUSD = async (
  address: string,
  chainId: number = defaultNetwork.chainId
): Promise<number> => {
  const lower = address.toLowerCase();
  const cacheKey = `${chainId}:${lower}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey)!;
  try {
    const platform = PLATFORM_BY_CHAIN[chainId] || PLATFORM_BY_CHAIN[baseConfig.chainId];
    const resp = await axios.get(
      `https://api.coingecko.com/api/v3/simple/token_price/${platform}`,
      { params: { contract_addresses: address, vs_currencies: "usd" }, timeout: 5000 }
    );
    const price = resp.data?.[lower]?.usd;
    if (price) {
      cache.set(cacheKey, price);
      return price;
    }
  } catch (e) {
    // ignore, fallback
  }
  return 0;
};

export const getAssetMeta = (address: string, chainId?: number) => {
  const lower = address.toLowerCase();
  if (chainId) {
    return assetMetaByChain.get(chainId)?.get(lower);
  }
  for (const map of assetMetaByChain.values()) {
    const meta = map.get(lower);
    if (meta) return meta;
  }
  return undefined;
};

export const assetMeta = new Map(
  [...assetMetaByChain.values()].flatMap((map) => Array.from(map.entries()))
);
