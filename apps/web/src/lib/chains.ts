import { arbitrum, base } from "wagmi/chains";

export const supportedChains = [arbitrum, base];

export const chainName = (id: number) => {
  const c = supportedChains.find((c) => c.id === id);
  if (!c) return "Unknown";
  // Override wagmi's "Arbitrum One" to just "Arbitrum" for UI display
  if (c.id === 42161) return "Arbitrum";
  return c.name;
};
