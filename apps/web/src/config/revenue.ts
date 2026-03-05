/**
 * Revenue distribution configuration
 * These percentages define how protocol revenue is distributed
 */
export const REVENUE_DISTRIBUTION = {
  stakerShare: 75,
  referrerShare: 10,
  treasuryShare: 15,
} as const;

// Validate that percentages sum to 100
const total =
  REVENUE_DISTRIBUTION.stakerShare + REVENUE_DISTRIBUTION.referrerShare + REVENUE_DISTRIBUTION.treasuryShare;
if (total !== 100) {
  console.warn(`Revenue distribution percentages sum to ${total}%, expected 100%`);
}
