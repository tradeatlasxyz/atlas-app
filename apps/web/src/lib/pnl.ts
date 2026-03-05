import { fetchPriceUSD, getAssetMeta } from "./prices";
import { formatUnits } from "viem";

export const computePortfolioValue = async (
  composition: any[],
  chainId?: number
): Promise<number> => {
  let total = 0;
  for (const item of composition) {
    const meta = getAssetMeta(item.asset, chainId);
    if (!meta) continue;
    const bal = Number(formatUnits(BigInt(item.balance.hex || item.balance._hex || item.balance), meta.decimals));
    const price = await fetchPriceUSD(item.asset, chainId);
    total += bal * price;
  }
  return total;
};
