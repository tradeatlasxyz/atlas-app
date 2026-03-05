import { ethers } from "ethers";

type QueryFilter = ethers.EventFilter;

type QueryFilterSafeOptions = {
  fromBlock?: number;
  toBlock?: number;
  chunkSize?: number;
};

export const queryFilterSafe = async (
  contract: ethers.Contract,
  filter: QueryFilter,
  provider: ethers.providers.Provider,
  options?: QueryFilterSafeOptions,
): Promise<ethers.Event[]> => {
  const latestBlock = options?.toBlock ?? (await provider.getBlockNumber());
  const startBlock = Math.max(0, options?.fromBlock ?? 0);

  if (startBlock > latestBlock) {
    return [];
  }

  // Fast path first: query full range since inception.
  try {
    return await contract.queryFilter(filter, startBlock, latestBlock);
  } catch {
    // Fall back to chunked querying for providers that reject large ranges.
  }

  const chunkSize = Math.max(10_000, options?.chunkSize ?? 500_000);
  const events: ethers.Event[] = [];

  for (let from = startBlock; from <= latestBlock; from += chunkSize) {
    const to = Math.min(from + chunkSize - 1, latestBlock);
    const chunkEvents = await contract.queryFilter(filter, from, to);
    if (chunkEvents.length > 0) {
      events.push(...chunkEvents);
    }
  }

  return events;
};
