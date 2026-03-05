import { ethers } from "ethers";

// Approximate block times in seconds per chain
const BLOCK_TIMES: Record<number, number> = {
  42161: 0.25, // Arbitrum One
  8453: 2, // Base
};

// Chunk sizes tuned per chain. Alchemy/premium RPCs support larger ranges,
// but we use conservative defaults that work for public RPCs too.
// queryFilterChunked will retry with smaller chunks on failure.
const CHUNK_SIZES: Record<number, number> = {
  42161: 2_000_000, // Arbitrum: ~5.8 days per chunk
  8453: 5_000_000, // Base: ~116 days per chunk
};

/**
 * Get the number of blocks to look back for a given number of days on a chain.
 */
export const getBlockLookback = (chainId: number, days: number): number => {
  const blockTime = BLOCK_TIMES[chainId] || 2;
  return Math.ceil((days * 86400) / blockTime);
};

/**
 * Query contract events across a (potentially large) block range,
 * automatically splitting into smaller chunks when needed.
 *
 * Public Arbitrum RPCs sometimes reject very large ranges, so we split
 * the range into chunks and retry with smaller chunks on failure.
 */
export const queryFilterChunked = async (
  contract: ethers.Contract,
  filter: ethers.EventFilter,
  fromBlock: number,
  toBlock: number,
  chainId: number = 8453,
): Promise<ethers.Event[]> => {
  const chunkSize = CHUNK_SIZES[chainId] || 2_000_000;
  const range = toBlock - fromBlock;

  // Small range -> single call
  if (range <= chunkSize) {
    return contract.queryFilter(filter, fromBlock, toBlock);
  }

  // Large range -> chunk it
  const events: ethers.Event[] = [];
  for (let start = fromBlock; start <= toBlock; start += chunkSize) {
    const end = Math.min(start + chunkSize - 1, toBlock);
    try {
      const chunk = await contract.queryFilter(filter, start, end);
      events.push(...chunk);
    } catch (err: any) {
      // If chunk is too large for RPC, try halving it
      if (chunkSize > 100_000) {
        const halfChunk = Math.floor(chunkSize / 2);
        const mid = start + halfChunk;
        try {
          const firstHalf = await contract.queryFilter(filter, start, Math.min(mid, end));
          events.push(...firstHalf);
          if (mid < end) {
            const secondHalf = await contract.queryFilter(filter, mid + 1, end);
            events.push(...secondHalf);
          }
        } catch {
          console.warn(`[queryFilterChunked] Skipping blocks ${start}-${end}: ${err?.message}`);
        }
      } else {
        console.warn(`[queryFilterChunked] Skipping blocks ${start}-${end}: ${err?.message}`);
      }
    }
  }
  return events;
};
