"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAccount, useChainId, usePublicClient, useReadContract, useSwitchChain, useWriteContract } from "wagmi";
import { formatUnits } from "viem";
import { Nav } from "@/components/nav";
import { useToast } from "@/components/toast";
import { DEFAULT_CHAIN_ID } from "@/config/networks";
import { BRAND_DOMAIN } from "@/config/brand";
import { referralRegistryAbi, referralRewardPoolAbi } from "@/lib/abi";
import { isAtlasApiError } from "@/lib/atlas-api";
import { resolveNetworkConfig } from "@/lib/network-utils";
import { type ReferralAddressSummary, fetchReferralAddressSummary, fetchReferralStats } from "@/lib/referrals-api";
import { decodeReferralCode, encodeReferralCode, ZERO_BYTES32 } from "@/lib/referral";

const NETWORK_STORAGE_KEY = "atlas-selected-network";
const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
const CODE_REGEX = /^[A-Za-z0-9_]{1,20}$/;

const shortenAddress = (value: string) => `${value.slice(0, 6)}…${value.slice(-4)}`;

const formatUsdc = (raw: bigint) => {
  const value = Number(formatUnits(raw, 6));
  if (!Number.isFinite(value)) return "$0.00";
  return `$${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
};

const parseBigInt = (value: string | number | bigint | null | undefined) => {
  if (value === null || value === undefined) return 0n;
  try {
    return BigInt(value);
  } catch {
    return 0n;
  }
};

const formatCooldown = (seconds: bigint) => {
  const total = Number(seconds);
  if (!Number.isFinite(total) || total <= 0) return "Ready to claim";

  const days = Math.floor(total / 86_400);
  const hours = Math.floor((total % 86_400) / 3_600);
  const minutes = Math.floor((total % 3_600) / 60);
  const secs = total % 60;

  if (days > 0) {
    return `${days}d ${hours}h ${minutes}m`;
  }

  return `${hours}h ${minutes}m ${secs}s`;
};

const normalizeError = (error: unknown) => {
  if (isAtlasApiError(error)) {
    if (error.status === 502) {
      return "Referral API is unreachable (502). Check NEXT_PUBLIC_API_URL (and redeploy/restart).";
    }
    return error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Request failed";
};

const extractReferredDeposits = (summary: ReferralAddressSummary | undefined) => {
  return (summary?.latestAttributions || []).filter((row) => row.eventType === "ReferredDeposit");
};

export default function ReferralsPage() {
  const [network, setNetwork] = useState(DEFAULT_CHAIN_ID.toString());
  const [codeInput, setCodeInput] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [referralBaseUrl, setReferralBaseUrl] = useState(`https://${BRAND_DOMAIN}`);

  const { address, isConnected } = useAccount();
  const walletChainId = useChainId();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync, isPending } = useWriteContract();
  const { Toast, push } = useToast();

  const networkConfig = useMemo(() => resolveNetworkConfig(network), [network]);
  const chainId = networkConfig.chainId;
  const publicClient = usePublicClient({ chainId });

  const referralRegistryAddress = networkConfig.referralRegistryAddress as `0x${string}` | undefined;
  const rewardPoolAddress = networkConfig.referralRewardPoolAddress as `0x${string}` | undefined;

  useEffect(() => {
    const stored = localStorage.getItem(NETWORK_STORAGE_KEY);
    if (stored) {
      setNetwork(stored);
    }

    const handleNetworkChange = (event: CustomEvent<{ network: string }>) => {
      setNetwork(event.detail.network);
    };

    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === NETWORK_STORAGE_KEY && event.newValue) {
        setNetwork(event.newValue);
      }
    };

    window.addEventListener("network-changed", handleNetworkChange as EventListener);
    window.addEventListener("storage", handleStorageChange);

    setReferralBaseUrl(window.location.origin || `https://${BRAND_DOMAIN}`);

    return () => {
      window.removeEventListener("network-changed", handleNetworkChange as EventListener);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  const {
    data: referralSummary,
    isLoading: referralSummaryLoading,
    refetch: refetchReferralSummary,
    error: referralSummaryError,
  } = useQuery({
    queryKey: ["referralSummary", address],
    queryFn: () => fetchReferralAddressSummary(address!),
    enabled: !!address && isConnected,
  });

  const { data: referralStats } = useQuery({
    queryKey: ["referralStats"],
    queryFn: fetchReferralStats,
  });

  const {
    data: affiliateCodesData,
    isLoading: affiliateCodesLoading,
    refetch: refetchAffiliateCodes,
  } = useReadContract({
    address: referralRegistryAddress,
    abi: referralRegistryAbi,
    functionName: "getAffiliateCodes",
    args: address ? [address as `0x${string}`] : undefined,
    chainId,
    query: {
      enabled: !!referralRegistryAddress && !!address && isConnected,
    },
  });

  const normalizedCodeInput = codeInput.trim();
  const codeFormatValid = CODE_REGEX.test(normalizedCodeInput);
  const encodedCodeInput = useMemo(() => {
    if (!codeFormatValid) return null;
    return encodeReferralCode(normalizedCodeInput);
  }, [codeFormatValid, normalizedCodeInput]);

  const { data: existingCodeOwner } = useReadContract({
    address: referralRegistryAddress,
    abi: referralRegistryAbi,
    functionName: "codeOwners",
    args: encodedCodeInput ? [encodedCodeInput] : undefined,
    chainId,
    query: {
      enabled: !!referralRegistryAddress && !!encodedCodeInput,
    },
  });

  const {
    data: claimableInfo,
    refetch: refetchClaimableInfo,
  } = useReadContract({
    address: rewardPoolAddress,
    abi: referralRewardPoolAbi,
    functionName: "getClaimableInfo",
    args: address ? [address as `0x${string}`] : undefined,
    chainId,
    query: {
      enabled: !!rewardPoolAddress && !!address && isConnected,
    },
  });

  const ownedCodes = useMemo(() => {
    const onChainCodes = Array.isArray(affiliateCodesData)
      ? (affiliateCodesData as readonly `0x${string}`[])
      : [];

    if (onChainCodes.length > 0) {
      return [...onChainCodes];
    }

    return (referralSummary?.referralCodes || []) as `0x${string}`[];
  }, [affiliateCodesData, referralSummary?.referralCodes]);

  const hasCodes = ownedCodes.length > 0;

  const codeMetrics = useMemo(() => {
    const userSets = new Map<string, Set<string>>();
    const volumeMap = new Map<string, bigint>();
    const depositMap = new Map<string, number>();

    const deposits = extractReferredDeposits(referralSummary);
    for (const row of deposits) {
      const code = row.referralCode?.toLowerCase();
      if (!code || code === ZERO_BYTES32) continue;

      const trader = row.traderAddress?.toLowerCase();
      if (trader) {
        if (!userSets.has(code)) userSets.set(code, new Set());
        userSets.get(code)!.add(trader);
      }

      const existingVolume = volumeMap.get(code) || 0n;
      volumeMap.set(code, existingVolume + parseBigInt(row.depositAmountWei));
      depositMap.set(code, (depositMap.get(code) || 0) + 1);
    }

    return { userSets, volumeMap, depositMap };
  }, [referralSummary]);

  const referredDeposits = useMemo(() => extractReferredDeposits(referralSummary), [referralSummary]);

  const claimableAmount = parseBigInt(Array.isArray(claimableInfo) ? claimableInfo[0] : 0n);
  const cooldownEndsAt = parseBigInt(Array.isArray(claimableInfo) ? claimableInfo[1] : 0n);
  const cooldownRemaining = parseBigInt(Array.isArray(claimableInfo) ? claimableInfo[2] : 0n);
  const canClaim = claimableAmount > 0n && cooldownRemaining === 0n;

  const handleCopyLink = async (code: string) => {
    const decoded = decodeReferralCode(code) || code;
    const referralLink = `${referralBaseUrl}/?ref=${encodeURIComponent(decoded)}`;

    try {
      await navigator.clipboard.writeText(referralLink);
      setCopiedCode(code.toLowerCase());
      push("Referral link copied to clipboard", "success");
      window.setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      push("Failed to copy referral link", "error");
    }
  };

  const handleRegister = async () => {
    if (!address || !isConnected) {
      push("Connect your wallet first", "error");
      return;
    }

    if (!referralRegistryAddress || !publicClient) {
      push("Referral registry is not configured for this network", "error");
      return;
    }

    if (!codeFormatValid) {
      push("Code must be 1-20 letters, numbers, or underscores", "error");
      return;
    }

    const encoded = encodeReferralCode(normalizedCodeInput);
    if (!encoded) {
      push("Invalid referral code format", "error");
      return;
    }

    if (existingCodeOwner && existingCodeOwner.toLowerCase() !== ZERO_ADDRESS) {
      push("That referral code is already taken", "error");
      return;
    }

    try {
      setIsRegistering(true);
      const sim = await publicClient.simulateContract({
        address: referralRegistryAddress,
        abi: referralRegistryAbi,
        functionName: "registerCode",
        args: [encoded],
        account: address,
      });

      if (walletChainId !== chainId) {
        if (!switchChainAsync) {
          push(`Switch your wallet network to ${networkConfig.name} to continue`, "error");
          return;
        }
        await switchChainAsync({ chainId });
      }

      const hash = await writeContractAsync({ ...sim.request, chainId });
      await publicClient.waitForTransactionReceipt({ hash });

      push("Referral code created", "success");
      setCodeInput("");
      await Promise.all([refetchAffiliateCodes(), refetchReferralSummary()]);
    } catch (error) {
      push(normalizeError(error), "error");
    } finally {
      setIsRegistering(false);
    }
  };

  const handleClaim = async () => {
    if (!address || !isConnected) {
      push("Connect your wallet first", "error");
      return;
    }

    if (!rewardPoolAddress || !publicClient) {
      push("Referral reward pool is not configured for this network", "error");
      return;
    }

    if (!canClaim) {
      push("Rewards are still in cooldown", "info");
      return;
    }

    try {
      setIsClaiming(true);
      const sim = await publicClient.simulateContract({
        address: rewardPoolAddress,
        abi: referralRewardPoolAbi,
        functionName: "claim",
        account: address,
      });

      if (walletChainId !== chainId) {
        if (!switchChainAsync) {
          push(`Switch your wallet network to ${networkConfig.name} to continue`, "error");
          return;
        }
        await switchChainAsync({ chainId });
      }

      const hash = await writeContractAsync({ ...sim.request, chainId });
      await publicClient.waitForTransactionReceipt({ hash });

      push("Referral rewards claimed", "success");
      await Promise.all([refetchClaimableInfo(), refetchReferralSummary()]);
    } catch (error) {
      push(normalizeError(error), "error");
    } finally {
      setIsClaiming(false);
    }
  };

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 py-6">
        <Nav />
      </div>

      <div className="max-w-7xl mx-auto px-4 pb-12 space-y-6">
        <header className="space-y-2">
          <div className="text-sm text-muted">Affiliate Dashboard</div>
          <h1 className="text-3xl md:text-4xl font-display font-light tracking-tight">Referrals</h1>
          <p className="text-sm text-muted">
            Register referral codes, share links, track referred deposits, and claim rewards.
          </p>
        </header>

        {!isConnected || !address ? (
          <section className="card p-6 space-y-3" data-testid="referrals-connect-prompt">
            <h2 className="text-lg font-semibold">Connect your wallet</h2>
            <p className="text-sm text-muted">Connect your wallet to create a referral code and claim rewards.</p>
            {referralStats && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="rounded-2xl border border-border bg-card/50 p-4">
                  <div className="text-xs text-muted mb-1">Referred Deposits</div>
                  <div className="text-2xl font-semibold text-accent2">{referralStats.referredDeposits.toLocaleString()}</div>
                </div>
                <div className="rounded-2xl border border-border bg-card/50 p-4">
                  <div className="text-xs text-muted mb-1">Unique Referrers</div>
                  <div className="text-2xl font-semibold text-accent2">{referralStats.uniqueReferrers.toLocaleString()}</div>
                </div>
                <div className="rounded-2xl border border-border bg-card/50 p-4">
                  <div className="text-xs text-muted mb-1">Referred Volume</div>
                  <div className="text-2xl font-semibold text-emerald-400">{formatUsdc(parseBigInt(referralStats.referredVolumeWei))}</div>
                </div>
              </div>
            )}
          </section>
        ) : (
          <>
            <section className="card p-6 space-y-4" data-testid="referral-registration-section">
              <div>
                <h2 className="text-lg font-semibold">Code Registration</h2>
                <p className="text-sm text-muted">Create a referral code (1-20 chars, letters/numbers/underscores).</p>
              </div>

              {!referralRegistryAddress ? (
                <p className="text-sm text-muted">Referral registry is not configured for this network yet.</p>
              ) : (
                <div className="space-y-3 max-w-xl">
                  <input
                    data-testid="referral-code-input"
                    placeholder="Enter code (max 20 chars)"
                    maxLength={20}
                    value={codeInput}
                    onChange={(event) => setCodeInput(event.target.value)}
                    className="w-full rounded-full border border-border bg-surface px-4 py-2.5 text-sm focus:outline-none focus:border-accent transition-colors"
                  />

                  {normalizedCodeInput.length > 0 && !codeFormatValid && (
                    <p className="text-xs text-red-400">Code must be 1-20 letters, numbers, or underscores.</p>
                  )}

                  {codeFormatValid && existingCodeOwner && existingCodeOwner.toLowerCase() !== ZERO_ADDRESS && (
                    <p className="text-xs text-red-400">This code is already registered.</p>
                  )}

                  <button
                    data-testid="create-referral-code"
                    onClick={handleRegister}
                    disabled={
                      isRegistering ||
                      isPending ||
                      !codeFormatValid ||
                      !encodedCodeInput ||
                      (!!existingCodeOwner && existingCodeOwner.toLowerCase() !== ZERO_ADDRESS)
                    }
                    className="btn-primary px-6 py-2.5 rounded-full disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                  >
                    {isRegistering || isPending ? "Submitting..." : "Create Referral Code"}
                  </button>
                </div>
              )}
            </section>

            {affiliateCodesLoading || referralSummaryLoading ? (
              <div className="text-sm text-muted">Loading referral dashboard...</div>
            ) : !hasCodes ? (
              <section className="card p-6">
                <h2 className="text-lg font-semibold mb-2">No referral codes yet</h2>
                <p className="text-sm text-muted">Create your first code above to unlock referrals tracking and reward claims.</p>
              </section>
            ) : (
              <>
                <section className="card p-6 space-y-4" data-testid="my-codes-section">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-lg font-semibold">My Codes</h2>
                    <div className="text-xs text-muted">{ownedCodes.length} total</div>
                  </div>

                  <div className="space-y-3">
                    {ownedCodes.map((code) => {
                      const codeKey = code.toLowerCase();
                      const decoded = decodeReferralCode(code) || code;
                      const shareLink = `${referralBaseUrl}/?ref=${encodeURIComponent(decoded)}`;
                      const usersCount = codeMetrics.userSets.get(codeKey)?.size ?? referralSummary?.referredUsers ?? 0;
                      const codeVolume = codeMetrics.volumeMap.get(codeKey);
                      const volume = codeVolume && codeVolume > 0n
                        ? codeVolume
                        : parseBigInt(referralSummary?.referredVolumeWei);

                      return (
                        <div key={code} className="rounded-2xl border border-accent/20 bg-accent/5 p-5 space-y-4 hover:border-accent/40 transition-colors">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="font-mono text-base font-medium text-accent2 break-all">{decoded}</div>
                            <button
                              data-testid={`copy-referral-link-${decoded}`}
                              className="btn-ghost px-4 py-1.5 text-xs rounded-full border border-border hover:border-accent/50 transition-colors"
                              onClick={() => handleCopyLink(code)}
                            >
                              {copiedCode === codeKey ? "✓ Copied" : "Copy Link"}
                            </button>
                          </div>

                          <div className="text-xs text-muted break-all bg-surface/50 rounded-lg px-3 py-2">{shareLink}</div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                            <div className="bg-card/30 rounded-xl p-3">
                              <div className="text-xs text-muted mb-1">Referred Users</div>
                              <div className="text-lg font-semibold text-accent2">{usersCount.toLocaleString()}</div>
                            </div>
                            <div className="bg-card/30 rounded-xl p-3">
                              <div className="text-xs text-muted mb-1">Total Referred TVL</div>
                              <div className="text-lg font-semibold text-emerald-400">{formatUsdc(volume)}</div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="card p-6 space-y-4" data-testid="referred-users-section">
                  <h2 className="text-lg font-semibold">Referred Users</h2>
                  {referredDeposits.length === 0 ? (
                    <p className="text-sm text-muted">No referred deposits indexed yet.</p>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-border">
                      <table className="w-full text-sm">
                        <thead className="bg-card/50 text-muted">
                          <tr>
                            <th className="text-left py-3 px-4 font-medium">Vault</th>
                            <th className="text-left py-3 px-4 font-medium">User</th>
                            <th className="text-right py-3 px-4 font-medium">Deposit (USDC)</th>
                            <th className="text-right py-3 px-4 font-medium">Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/40">
                          {referredDeposits.map((row) => {
                            const vault = row.vaultAddress || "";
                            const trader = row.traderAddress || "";
                            const timestamp = row.blockTimestamp ? new Date(row.blockTimestamp) : null;

                            return (
                              <tr key={`${row.txHash}-${row.blockNumber}`} className="hover:bg-card/30 transition-colors">
                                <td className="py-3 px-4">
                                  {vault ? (
                                    <Link
                                      href={`${networkConfig.blockExplorer}/address/${vault}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-accent2 hover:text-accent font-mono transition-colors"
                                    >
                                      {shortenAddress(vault)}
                                    </Link>
                                  ) : (
                                    <span className="text-muted">-</span>
                                  )}
                                </td>
                                <td className="py-3 px-4">
                                  {trader ? (
                                    <Link
                                      href={`${networkConfig.blockExplorer}/address/${trader}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-accent2 hover:text-accent font-mono transition-colors"
                                    >
                                      {shortenAddress(trader)}
                                    </Link>
                                  ) : (
                                    <span className="text-muted">-</span>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-right font-semibold text-emerald-400">{formatUsdc(parseBigInt(row.depositAmountWei))}</td>
                                <td className="py-3 px-4 text-right text-muted">
                                  {timestamp ? timestamp.toLocaleDateString() : "-"}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                <section className="card p-6 space-y-4" data-testid="rewards-section">
                  <h2 className="text-lg font-semibold">Rewards</h2>

                  {!rewardPoolAddress ? (
                    <p className="text-sm text-muted">Referral reward pool is not configured for this network yet.</p>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                        <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4">
                          <div className="text-xs text-muted mb-1">Accrued Rewards</div>
                          <div className="text-2xl font-semibold text-emerald-400">{formatUsdc(claimableAmount)}</div>
                        </div>
                        <div className="rounded-2xl border border-border bg-card/50 p-4">
                          <div className="text-xs text-muted mb-1">Cooldown</div>
                          <div className={`text-xl font-semibold ${cooldownRemaining > 0n ? 'text-amber-400' : 'text-emerald-400'}`}>
                            {formatCooldown(cooldownRemaining)}
                          </div>
                        </div>
                        <div className="rounded-2xl border border-border bg-card/50 p-4">
                          <div className="text-xs text-muted mb-1">Cooldown Ends</div>
                          <div className="text-sm font-semibold">
                            {cooldownEndsAt > 0n ? new Date(Number(cooldownEndsAt) * 1000).toLocaleString() : "-"}
                          </div>
                        </div>
                      </div>

                      <button
                        data-testid="claim-referral-rewards"
                        onClick={handleClaim}
                        disabled={!canClaim || isClaiming || isPending}
                        className="btn-primary px-6 py-2.5 rounded-full disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                      >
                        {isClaiming || isPending ? "Claiming..." : "Claim Rewards"}
                      </button>

                      <div className="space-y-2">
                        <h3 className="text-sm font-semibold">Claim History</h3>
                        {(referralSummary?.latestClaims || []).length === 0 ? (
                          <p className="text-sm text-muted">No claims yet.</p>
                        ) : (
                          <div className="overflow-x-auto rounded-xl border border-border">
                            <table className="w-full text-sm">
                              <thead className="bg-card/50 text-muted">
                                <tr>
                                  <th className="text-left py-3 px-4 font-medium">Transaction</th>
                                  <th className="text-right py-3 px-4 font-medium">Amount (USDC)</th>
                                  <th className="text-right py-3 px-4 font-medium">Date</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border/40">
                                {referralSummary!.latestClaims.map((claim) => {
                                  const timestamp = claim.blockTimestamp ? new Date(claim.blockTimestamp) : null;
                                  return (
                                    <tr key={`${claim.txHash}-${claim.blockNumber}`} className="hover:bg-card/30 transition-colors">
                                      <td className="py-3 px-4">
                                        <Link
                                          href={`${networkConfig.blockExplorer}/tx/${claim.txHash}`}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="font-mono text-accent2 hover:text-accent transition-colors"
                                        >
                                          {shortenAddress(claim.txHash)}
                                        </Link>
                                      </td>
                                      <td className="py-3 px-4 text-right font-semibold text-emerald-400">
                                        {formatUsdc(parseBigInt(claim.amountWei))}
                                      </td>
                                      <td className="py-3 px-4 text-right text-muted">
                                        {timestamp ? timestamp.toLocaleDateString() : "-"}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </section>
              </>
            )}

            {referralSummaryError && (
              <section className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5 text-sm text-red-400 dark:text-red-300">
                <div className="font-medium mb-1">Error loading referral data</div>
                <div className="text-red-400/80 dark:text-red-300/80">{normalizeError(referralSummaryError)}</div>
              </section>
            )}
          </>
        )}
      </div>
      {Toast}
    </div>
  );
}
