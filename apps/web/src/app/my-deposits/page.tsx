"use client";
import { useAccount, useReadContracts } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { useState, useEffect, useMemo } from "react";
import { fetchUserDeposits } from "@/lib/metrics";
import { Nav } from "@/components/nav";

import Link from "next/link";
import { DEFAULT_CHAIN_ID } from "@/config/networks";
import { useWalletConnectionState } from "@/hooks/useWalletConnectionState";
import { useWalletConnectAction } from "@/hooks/useWalletConnectAction";
import { resolveNetworkConfig } from "@/lib/network-utils";
import { referralRegistryAbi } from "@/lib/abi";
import { decodeReferralCode, ZERO_BYTES32 } from "@/lib/referral";

const NETWORK_STORAGE_KEY = "atlas-selected-network";
const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
const font = "var(--font-secondary, Inter, sans-serif)";

const shortenAddress = (value: string) => `${value.slice(0, 6)}…${value.slice(-4)}`;

export default function MyDepositsPage() {
  const [network, setNetwork] = useState(DEFAULT_CHAIN_ID.toString());
  const { openWalletModal } = useWalletConnectAction();
  const { address, isConnectedStrict, isConnectionPending } = useWalletConnectionState();
  const networkConfig = useMemo(() => resolveNetworkConfig(network), [network]);

  const { data: deposits, isLoading } = useQuery({
    queryKey: ["userDeposits", address, network],
    queryFn: () => (address ? fetchUserDeposits(address, network) : []),
    enabled: !!address && isConnectedStrict,
  });

  const referralContracts = useMemo(() => {
    if (!address || !networkConfig.referralRegistryAddress || !deposits || deposits.length === 0) {
      return [];
    }

    return deposits.map((deposit) => ({
      address: networkConfig.referralRegistryAddress as `0x${string}`,
      abi: referralRegistryAbi,
      functionName: "getTraderReferralInfo" as const,
      args: [deposit.pool as `0x${string}`, address as `0x${string}`] as const,
      chainId: networkConfig.chainId,
    }));
  }, [address, deposits, networkConfig]);

  const { data: referralReads, isLoading: referralReadsLoading } = useReadContracts({
    contracts: referralContracts,
    query: {
      enabled: referralContracts.length > 0,
    },
  });

  const referralByPool = useMemo(() => {
    const map = new Map<string, { code: `0x${string}`; referrer: `0x${string}` }>();
    if (!deposits || !referralReads) return map;

    deposits.forEach((deposit, index) => {
      const result = referralReads[index]?.result as readonly [`0x${string}`, `0x${string}`] | undefined;
      if (!result) return;
      map.set(deposit.pool.toLowerCase(), {
        code: result[0],
        referrer: result[1],
      });
    });

    return map;
  }, [deposits, referralReads]);

  useEffect(() => {
    const stored = localStorage.getItem(NETWORK_STORAGE_KEY);
    if (stored) setNetwork(stored);

    const handleNetworkChange = (e: CustomEvent<{ network: string }>) => {
      setNetwork(e.detail.network);
    };
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === NETWORK_STORAGE_KEY && e.newValue) setNetwork(e.newValue);
    };

    window.addEventListener("network-changed", handleNetworkChange as EventListener);
    window.addEventListener("storage", handleStorageChange);
    return () => {
      window.removeEventListener("network-changed", handleNetworkChange as EventListener);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  const totalValue = deposits?.reduce((sum, d) => sum + d.value, 0) || 0;

  if (!isConnectedStrict || !address) {
    return (
      <div className="min-h-screen relative overflow-hidden">

        <div className="relative z-50 max-w-7xl mx-auto px-4 py-6">
          <Nav />
        </div>
        <div className="relative z-10 flex items-center justify-center" style={{ minHeight: "calc(100vh - 120px)" }}>
          <div className="text-center">
            <h1
              style={{
                fontFamily: "var(--font-display)",
                fontSize: "clamp(36px, 5vw, 64px)",
                fontWeight: 600,
                letterSpacing: "-0.02em",
                color: "var(--foreground)",
                marginBottom: "1rem",
              }}
            >
              Connect Your Wallet
            </h1>
            <p style={{ fontFamily: font, fontSize: "16px", color: "#666" }}>
              Please connect your wallet to view your deposits.
            </p>
            <button
              type="button"
              onClick={() => void openWalletModal()}
              className="mt-6 btn-primary px-6 py-2.5 rounded-full"
            >
              {isConnectionPending ? "Connecting Wallet..." : "Connect Wallet"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative overflow-hidden">

      <div className="relative z-50 max-w-7xl mx-auto px-4 py-6">
        <Nav />
      </div>
      <div className="relative z-10 max-w-7xl mx-auto px-4 py-8 space-y-6">
        {/* ── Portfolio Banner ── */}
        <div
          className="rounded-2xl overflow-hidden relative"
          style={{
            backgroundImage: "url('/brand/atlas/landing/vault-banner.png')",
            backgroundSize: "cover",
            backgroundPosition: "center",
            imageRendering: "pixelated",
            minHeight: "140px",
            border: "1px solid #e0e0e0",
          }}
        >
          <div className="relative px-6 py-6">
            <div style={{ fontFamily: font, fontSize: "13px", color: "#1c1c1c", opacity: 0.7 }}>
              My Portfolio
            </div>
            <div className="flex items-center gap-2 mt-1">
              <h1
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: "28px",
                  fontWeight: 600,
                  color: "#1c1c1c",
                }}
              >
                My Portfolio
              </h1>
              <span
                className="px-2 py-0.5 rounded-full text-xs"
                style={{ background: "rgba(0,0,0,0.08)", color: "#1c1c1c" }}
              >
                • Live
              </span>
            </div>
            <div className="mt-2">
              <div style={{ fontFamily: font, fontSize: "12px", color: "#1c1c1c", opacity: 0.6 }}>
                Total Value
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: "32px",
                  fontWeight: 600,
                  color: "#1c1c1c",
                }}
              >
                ${totalValue.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </div>
            </div>
          </div>
        </div>

        {/* ── Risk Warning Banner ── */}
        <div
          className="rounded-2xl px-5 py-3 flex items-center gap-3"
          style={{ background: "#C6B9FF" }}
        >
          <svg className="w-5 h-5 flex-shrink-0" fill="#1c1c1c" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
              clipRule="evenodd"
            />
          </svg>
          <div style={{ fontFamily: font, fontSize: "13px", color: "#1c1c1c", fontWeight: 500 }}>
            <span style={{ fontWeight: 700 }}>Risk Warning</span>
            <span className="ml-1">
              Trading involves risk. Past performance is not indicative of future results. Only invest what you can afford to lose.
            </span>
          </div>
        </div>

        {/* ── Deposits Tab Bar ── */}
        <div className="flex gap-2">
          <button
            className="px-4 py-2 rounded-full text-sm font-medium"
            style={{ background: "var(--foreground)", color: "var(--background)" }}
          >
            All
          </button>
          <button
            className="px-4 py-2 rounded-full text-sm font-medium border"
            style={{ borderColor: "var(--border)", color: "var(--foreground)", background: "transparent" }}
          >
            Deposits
          </button>
        </div>

        {/* ── Deposits Table ── */}
        {isLoading ? (
          <div className="text-muted text-sm">Loading deposits...</div>
        ) : !deposits || deposits.length === 0 ? (
          <div
            className="rounded-2xl p-8 text-center"
            style={{
              background: "var(--background-secondary, #f5f5f5)",
              border: "1px solid var(--border)",
            }}
          >
            <div className="flex items-center justify-center gap-2 mb-3">
              <svg className="w-5 h-5" fill="none" stroke="#C6B9FF" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span style={{ fontFamily: font, fontSize: "15px", fontWeight: 600, color: "var(--foreground)" }}>
                No Deposits Yet
              </span>
            </div>
            <p style={{ fontFamily: font, fontSize: "13px", color: "var(--foreground)", opacity: 0.6, marginBottom: "16px" }}>
              You haven&apos;t deposited into any vaults.
            </p>
            <p style={{ fontFamily: font, fontSize: "12px", color: "var(--foreground)", opacity: 0.4 }}>
              Once deposited, you will see it here.
            </p>
          </div>
        ) : (
          <div
            className="rounded-2xl overflow-hidden"
            style={{
              background: "var(--background-secondary, #f5f5f5)",
              border: "1px solid var(--border)",
            }}
          >
            <div className="-mx-0 overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm" style={{ fontFamily: font }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border)" }}>
                    <th className="text-left py-3 px-5 text-xs text-muted font-medium">Deposits</th>
                    <th className="text-left py-3 px-5 text-xs text-muted font-medium">Value</th>
                    <th className="text-left py-3 px-5 text-xs text-muted font-medium">Referral</th>
                    <th className="text-right py-3 px-5 text-xs text-muted font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {deposits.map((deposit) => {
                    const referral = referralByPool.get(deposit.pool.toLowerCase());
                    const hasReferral = !!referral && referral.referrer.toLowerCase() !== ZERO_ADDRESS;
                    const readableCode = referral ? decodeReferralCode(referral.code) : null;
                    const formattedCode = referral && referral.code.toLowerCase() !== ZERO_BYTES32
                      ? readableCode ?? `${referral.code.slice(0, 10)}…${referral.code.slice(-6)}`
                      : null;
                    return (
                      <tr
                        key={deposit.pool}
                        style={{ borderBottom: "1px solid var(--border)" }}
                      >
                        <td className="py-4 px-5">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-8 h-8 rounded-lg overflow-hidden flex-shrink-0"
                              style={{
                                backgroundImage: "url('/brand/atlas/landing/vault-banner.png')",
                                backgroundSize: "cover",
                                backgroundPosition: "center",
                                imageRendering: "pixelated",
                              }}
                            />
                            <div>
                              <Link
                                href={`/pool/${deposit.pool}?network=${network}`}
                                className="font-semibold hover:underline"
                                style={{ color: "var(--foreground)" }}
                              >
                                {deposit.name}
                              </Link>
                              <div className="text-xs text-muted">{deposit.symbol}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-5 font-semibold">
                          ${deposit.value.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-4 px-5 text-xs">
                          {!networkConfig.referralRegistryAddress ? (
                            <span className="text-muted">—</span>
                          ) : referralReadsLoading ? (
                            <span className="text-muted">Loading…</span>
                          ) : hasReferral && referral ? (
                            <div className="space-y-0.5">
                              <Link
                                href={`${networkConfig.blockExplorer}/address/${referral.referrer}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-accent2 hover:underline font-mono"
                              >
                                {shortenAddress(referral.referrer)}
                              </Link>
                              {formattedCode && (
                                <div className="text-muted">Code: {formattedCode}</div>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                        <td className="py-4 px-5 text-right">
                          <Link
                            href={`/pool/${deposit.pool}?network=${network}`}
                            className="text-xs hover:underline"
                            style={{ color: "var(--foreground)", opacity: 0.6 }}
                          >
                            View →
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
