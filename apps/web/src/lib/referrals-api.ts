import { atlasApi, requestAtlas } from "@/lib/atlas-api";

export type ReferralAttribution = {
  eventType: string;
  vaultAddress: string | null;
  traderAddress: string | null;
  referrerAddress: string | null;
  referralCode: string | null;
  depositAmountWei: string | null;
  sharesWei: string | null;
  txHash: string;
  blockNumber: number;
  blockTimestamp: string | null;
};

export type ReferralClaim = {
  referrerAddress: string;
  amountWei: string;
  txHash: string;
  blockNumber: number;
  blockTimestamp: string | null;
};

export type ReferralAddressSummary = {
  address: string;
  referralCodes: string[];
  referredUsers: number;
  referredDeposits: number;
  referredVolumeWei: string;
  totalClaimedWei: string;
  latestAttributions: ReferralAttribution[];
  latestClaims: ReferralClaim[];
};

export type ReferralVaultSummary = {
  vaultAddress: string;
  referredDeposits: number;
  uniqueReferrers: number;
  referredVolumeWei: string;
  attributions: ReferralAttribution[];
};

export type ReferralStats = {
  referredDeposits: number;
  uniqueReferrers: number;
  uniqueReferredUsers: number;
  referredVolumeWei: string;
  claimedRewardsWei: string;
};

export const fetchReferralAddressSummary = async (address: string): Promise<ReferralAddressSummary> => {
  return requestAtlas(atlasApi.get<ReferralAddressSummary>(`/referrals/${address.toLowerCase()}`));
};

export const fetchReferralVaultSummary = async (vaultAddress: string): Promise<ReferralVaultSummary> => {
  return requestAtlas(atlasApi.get<ReferralVaultSummary>(`/referrals/vault/${vaultAddress.toLowerCase()}`));
};

export const fetchReferralStats = async (): Promise<ReferralStats> => {
  return requestAtlas(atlasApi.get<ReferralStats>("/referrals/stats"));
};
