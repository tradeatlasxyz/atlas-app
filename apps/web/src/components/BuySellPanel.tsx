"use client";

import { useEffect, useMemo, useState } from "react";
import { useWriteContract, useBalance, useReadContract, usePublicClient, useAccount, useChainId, useSwitchChain } from "wagmi";
import { parseUnits, maxUint256, formatUnits, encodeAbiParameters } from "viem";
import {
  poolLogicAbi,
  poolManagerLogicAbi,
  poolFactoryAbi,
  erc20Abi,
  easySwapperV2Abi,
  depositRouterAbi,
  referralRegistryAbi,
  acrossV3SpokePoolAbi,
  vaultWithdrawAndBridgeAbi,
} from "@/lib/abi";
import { getNetworkConfig, type NetworkConfig } from "@/config/networks";
import { getStoredReferralCode, subscribeReferralCodeUpdates } from "@/lib/referral";
import { InfoTooltip } from "./Tooltip";
import { useWalletConnectionState } from "@/hooks/useWalletConnectionState";
import { useWalletConnectAction } from "@/hooks/useWalletConnectAction";

interface Asset {
  address: string;
  symbol: string;
  decimals?: number;
  isDeposit?: boolean;
}

interface BuySellPanelProps {
  poolAddress: string;
  poolSymbol?: string;
  sharePrice?: number;
  supportedAssets: Asset[];
  networkConfig: NetworkConfig;
  chainId?: number;
  onSuccess?: () => void;
  requireRiskAcknowledgement?: boolean;
  riskAcknowledged?: boolean;
  onRiskAcknowledgedChange?: (accepted: boolean) => void;
  geoBlocked?: boolean;
  geoBlockedReason?: string;
}

type Mode = "buy" | "sell";

type BridgeQuote = {
  outputAmount: bigint;
  bridgeFeeAmount: bigint;
  quoteTimestamp: number;
  fillDeadline: number;
};

const parseNumberishToBigInt = (value: unknown): bigint | null => {
  if (typeof value === "bigint") return value;
  if (typeof value === "number" && Number.isFinite(value)) return BigInt(Math.floor(value));
  if (typeof value === "string" && value.length > 0) {
    try {
      return BigInt(value);
    } catch {
      return null;
    }
  }
  return null;
};

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
const BASE_CHAIN_ID = 8453;
const ARBITRUM_CHAIN_ID = 42161;
const BRIDGE_FILL_DEADLINE_SECONDS = 2 * 60 * 60;
const BRIDGE_STATUS_POLL_INTERVAL_MS = 5000;
const BRIDGE_STATUS_MAX_POLLS = 48; // ~4 minutes

const normalizeAcrossStatus = (payload: any): string => {
  const raw = String(
    payload?.status ??
    payload?.deposit?.status ??
    payload?.fillStatus ??
    payload?.state ??
    "",
  ).toLowerCase();
  return raw;
};

const isAcrossFillSuccess = (status: string): boolean => {
  return ["filled", "complete", "completed", "executed"].some((s) => status.includes(s));
};

const isAcrossFillFailure = (status: string): boolean => {
  return ["refund", "expired", "canceled", "failed", "reverted"].some((s) => status.includes(s));
};

const buildAcrossStatusUrls = (originTxHash: `0x${string}`, originChainId: number, destinationChainId: number): URL[] => {
  const byDepositId = new URL("https://app.across.to/api/deposit/status");
  byDepositId.searchParams.set("originChainId", originChainId.toString());
  byDepositId.searchParams.set("destinationChainId", destinationChainId.toString());
  byDepositId.searchParams.set("depositId", originTxHash);

  const byTxHash = new URL("https://app.across.to/api/deposit/status");
  byTxHash.searchParams.set("originChainId", originChainId.toString());
  byTxHash.searchParams.set("destinationChainId", destinationChainId.toString());
  byTxHash.searchParams.set("txHash", originTxHash);
  return [byDepositId, byTxHash];
};

export function BuySellPanel({
  poolAddress,
  poolSymbol = "POOL",
  sharePrice = 1,
  supportedAssets,
  networkConfig,
  chainId: chainIdProp,
  onSuccess,
  requireRiskAcknowledgement = false,
  riskAcknowledged = false,
  onRiskAcknowledgedChange,
  geoBlocked = false,
  geoBlockedReason,
}: BuySellPanelProps) {
  const { openWalletModal } = useWalletConnectAction();
  const account = useAccount();
  const { address: walletAddress, isConnectedStrict, isConnectionPending, isReconnecting } = useWalletConnectionState();
  const walletChainId = useChainId();
  const { switchChainAsync } = useSwitchChain();
  // Use wagmi's native isConnected as the primary check (more reliable across render cycles)
  const isWalletReady = account.isConnected || isConnectedStrict || isReconnecting;
  const address = account.address || walletAddress;
  const { writeContractAsync, isPending } = useWriteContract();
  const chainId = chainIdProp ?? networkConfig.chainId;
  const publicClient = usePublicClient({ chainId });
  const basePublicClient = usePublicClient({ chainId: BASE_CHAIN_ID });
  const baseNetworkConfig = getNetworkConfig(BASE_CHAIN_ID);
  const baseUsdcAddress = baseNetworkConfig?.usdcAddress as `0x${string}` | undefined;
  const destinationUsdcAddress = networkConfig.usdcAddress as `0x${string}` | undefined;
  const referralRegistryAddress = networkConfig.referralRegistryAddress as `0x${string}` | undefined;
  const { data: poolManagerLogic } = useReadContract({
    address: poolAddress as `0x${string}`,
    abi: poolLogicAbi,
    functionName: "poolManagerLogic",
    chainId,
  });

  const [mode, setMode] = useState<Mode>("buy");
  const [selectedAsset, setSelectedAsset] = useState<string>(
    supportedAssets[0]?.address || ""
  );
  const [amount, setAmount] = useState("");
  const [showDetails, setShowDetails] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [txStatus, setTxStatus] = useState<"idle" | "approving" | "depositing" | "bridging" | "withdrawing">("idle");
  const [txHash, setTxHash] = useState<`0x${string}` | null>(null);
  const [slippageBps, setSlippageBps] = useState<number>(50); // 0.5%
  const [referralCode, setReferralCode] = useState<`0x${string}` | null>(null);
  const [bridgeQuote, setBridgeQuote] = useState<BridgeQuote | null>(null);
  const [isBridgeQuoteLoading, setIsBridgeQuoteLoading] = useState(false);
  const [bridgeQuoteError, setBridgeQuoteError] = useState<string | null>(null);
  const [withdrawToBase, setWithdrawToBase] = useState(false);
  const [withdrawBridgeQuote, setWithdrawBridgeQuote] = useState<BridgeQuote | null>(null);
  const [isWithdrawBridgeQuoteLoading, setIsWithdrawBridgeQuoteLoading] = useState(false);
  const [withdrawBridgeQuoteError, setWithdrawBridgeQuoteError] = useState<string | null>(null);

  useEffect(() => {
    setReferralCode(getStoredReferralCode());
    return subscribeReferralCodeUpdates(setReferralCode);
  }, []);

  const canBridgeFromBase = mode === "buy"
    && chainId === ARBITRUM_CHAIN_ID
    && walletChainId === BASE_CHAIN_ID
    && !!networkConfig.vaultDepositForwarderAddress
    && !!baseNetworkConfig?.acrossSpokePoolAddress
    && !!baseUsdcAddress
    && !!destinationUsdcAddress;

  const canBridgeWithdrawToBase = mode === "sell"
    && chainId === ARBITRUM_CHAIN_ID
    && !!networkConfig.vaultWithdrawAndBridgeAddress
    && !!networkConfig.acrossSpokePoolAddress
    && !!destinationUsdcAddress
    && !!baseUsdcAddress;

  const bridgeAsset: Asset | null = canBridgeFromBase && baseUsdcAddress
    ? { address: baseUsdcAddress, symbol: "USDC (Base)", decimals: 6, isDeposit: true }
    : null;

  const activeAssetAddress = (bridgeAsset?.address || selectedAsset) as `0x${string}`;
  const activeAssetSymbol = bridgeAsset?.symbol || supportedAssets.find((a) => a.address === selectedAsset)?.symbol || "";
  const balanceChainId = canBridgeFromBase ? BASE_CHAIN_ID : chainId;

  // Get user balance for selected asset on the execution chain
  const { data: assetBalance } = useBalance({
    address,
    token: activeAssetAddress,
    chainId: balanceChainId,
  });

  // Get user balance of pool tokens (for sell mode)
  const { data: poolBalance } = useBalance({
    address,
    token: poolAddress as `0x${string}`,
    chainId,
  });

  const selectedAssetMeta = supportedAssets.find((a) => a.address === selectedAsset);
  const decimals = bridgeAsset?.decimals || selectedAssetMeta?.decimals || 18;

  // Fetch on-chain USD price for the selected deposit asset (via dHEDGE oracle)
  const { data: rawAssetPrice } = useReadContract({
    address: networkConfig.factoryAddress as `0x${string}`,
    abi: poolFactoryAbi,
    functionName: "getAssetPrice",
    args: activeAssetAddress ? [activeAssetAddress] : undefined,
    chainId,
    query: {
      enabled: !!activeAssetAddress && mode === "buy" && !canBridgeFromBase,
    },
  });
  // getAssetPrice returns an 18-decimal USD value
  const assetPriceUsd = rawAssetPrice ? Number(formatUnits(rawAssetPrice as bigint, 18)) : 0;

  // Calculate expected output
  const inputAmount = parseFloat(amount) || 0;

  const depositAmount = useMemo(() => {
    if (!amount || inputAmount <= 0) return null;
    return parseUnits(amount, decimals);
  }, [amount, decimals, inputAmount]);

  // Check if EasySwapper is authorized (needed early for estimatedOutput)
  const { data: isEasySwapperAllowed } = useReadContract({
    address: networkConfig.factoryAddress as `0x${string}`,
    abi: poolFactoryAbi,
    functionName: "customCooldownWhitelist",
    args: networkConfig.easySwapperV2Address
      ? [networkConfig.easySwapperV2Address as `0x${string}`]
      : undefined,
    chainId,
    query: {
      enabled: !!networkConfig.easySwapperV2Address,
    },
  });

  const pendingReferralCode = referralCode ?? getStoredReferralCode();

  const { data: referralCodeOwner } = useReadContract({
    address: referralRegistryAddress,
    abi: referralRegistryAbi,
    functionName: "codeOwners",
    args: pendingReferralCode ? [pendingReferralCode] : undefined,
    chainId,
    query: {
      enabled: !!referralRegistryAddress && !!pendingReferralCode,
    },
  });

  const { data: isReferralCodeFrozen } = useReadContract({
    address: referralRegistryAddress,
    abi: referralRegistryAbi,
    functionName: "frozenCodes",
    args: pendingReferralCode ? [pendingReferralCode] : undefined,
    chainId,
    query: {
      enabled: !!referralRegistryAddress && !!pendingReferralCode,
    },
  });

  const { data: isDepositRouterHandler } = useReadContract({
    address: referralRegistryAddress,
    abi: referralRegistryAbi,
    functionName: "isHandler",
    args: networkConfig.depositRouterAddress ? [networkConfig.depositRouterAddress as `0x${string}`] : undefined,
    chainId,
    query: {
      enabled: !!referralRegistryAddress && !!networkConfig.depositRouterAddress,
    },
  });

  const isReferralCodeRegistered = !!referralCodeOwner && referralCodeOwner.toLowerCase() !== ZERO_ADDRESS;
  const canUseReferralRouter = !!networkConfig.depositRouterAddress
    && !!pendingReferralCode
    && isReferralCodeRegistered
    && isReferralCodeFrozen !== true
    && isDepositRouterHandler === true;

  // Determine if we should use direct deposit (when EasySwapper is not available)
  const useDepositRouter = !canBridgeFromBase && canUseReferralRouter;
  const useDirectDeposit = !useDepositRouter && (!networkConfig.easySwapperV2Address || isEasySwapperAllowed === false);
  const easySwapperAddress = (networkConfig.easySwapperV2Address || poolAddress) as `0x${string}`;

  const { data: depositQuote } = useReadContract({
    address: easySwapperAddress,
    abi: easySwapperV2Abi,
    functionName: "depositQuote",
    args: depositAmount && mode === "buy" && !canBridgeFromBase && !useDirectDeposit && !useDepositRouter
      ? [poolAddress as `0x${string}`, selectedAsset as `0x${string}`, depositAmount]
      : undefined,
    chainId,
    query: {
      enabled: !!depositAmount && mode === "buy" && !canBridgeFromBase && !useDirectDeposit && !useDepositRouter,
    },
  });

  const expectedAmountReceived = useMemo(() => {
    if (!depositQuote || mode !== "buy" || useDepositRouter) return 0n;
    return (depositQuote * BigInt(10_000 - slippageBps)) / 10_000n;
  }, [depositQuote, mode, slippageBps, useDepositRouter]);

  useEffect(() => {
    if (!canBridgeFromBase || !depositAmount || depositAmount <= 0n || !baseUsdcAddress || !destinationUsdcAddress) {
      setBridgeQuote(null);
      setIsBridgeQuoteLoading(false);
      setBridgeQuoteError(null);
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(async () => {
      setIsBridgeQuoteLoading(true);
      setBridgeQuoteError(null);
      try {
        const apiUrl = new URL("https://app.across.to/api/suggested-fees");
        apiUrl.searchParams.set("originChainId", BASE_CHAIN_ID.toString());
        apiUrl.searchParams.set("destinationChainId", ARBITRUM_CHAIN_ID.toString());
        apiUrl.searchParams.set("inputToken", baseUsdcAddress);
        apiUrl.searchParams.set("outputToken", destinationUsdcAddress);
        apiUrl.searchParams.set("amount", depositAmount.toString());

        const response = await fetch(apiUrl.toString(), { signal: controller.signal });
        if (!response.ok) throw new Error("Across quote request failed");

        const payload = await response.json();
        const now = Math.floor(Date.now() / 1000);
        const outputAmount = parseNumberishToBigInt(payload?.expectedOutputAmount ?? payload?.outputAmount);
        const bridgeFeeAmount = parseNumberishToBigInt(payload?.totalRelayFee?.total);
        const quoteTimestamp = Number(payload?.timestamp);
        const fillDeadline = Number(payload?.fillDeadline);

        if (!outputAmount || outputAmount <= 0n) {
          throw new Error("Across quote missing output amount");
        }
        if (bridgeFeeAmount === null || bridgeFeeAmount < 0n) {
          throw new Error("Across quote missing bridge fee");
        }
        if (!Number.isFinite(quoteTimestamp) || quoteTimestamp <= 0) {
          throw new Error("Across quote missing timestamp");
        }
        if (!Number.isFinite(fillDeadline) || fillDeadline <= quoteTimestamp) {
          throw new Error("Across quote missing fill deadline");
        }
        if (fillDeadline > now + BRIDGE_FILL_DEADLINE_SECONDS + 3600) {
          throw new Error("Across quote fill deadline is outside expected range");
        }

        setBridgeQuote({
          outputAmount,
          bridgeFeeAmount,
          quoteTimestamp,
          fillDeadline,
        });
      } catch (err: any) {
        setBridgeQuote(null);
        setBridgeQuoteError(err?.message || "Failed to fetch Across quote");
      } finally {
        if (!controller.signal.aborted) {
          setIsBridgeQuoteLoading(false);
        }
      }
    }, 300);

    return () => {
      controller.abort();
      clearTimeout(timeout);
    };
  }, [canBridgeFromBase, depositAmount, baseUsdcAddress, destinationUsdcAddress]);

  useEffect(() => {
    if (!canBridgeWithdrawToBase || !withdrawToBase || mode !== "sell" || inputAmount <= 0 || !destinationUsdcAddress || !baseUsdcAddress) {
      setWithdrawBridgeQuote(null);
      setIsWithdrawBridgeQuoteLoading(false);
      setWithdrawBridgeQuoteError(null);
      return;
    }

    const estimatedUsdcOut = parseUnits(inputAmount.toFixed(6), 6);
    if (estimatedUsdcOut <= 0n) {
      setWithdrawBridgeQuote(null);
      setIsWithdrawBridgeQuoteLoading(false);
      setWithdrawBridgeQuoteError("Invalid withdrawal amount");
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(async () => {
      setIsWithdrawBridgeQuoteLoading(true);
      setWithdrawBridgeQuoteError(null);
      try {
        const apiUrl = new URL("https://app.across.to/api/suggested-fees");
        apiUrl.searchParams.set("originChainId", ARBITRUM_CHAIN_ID.toString());
        apiUrl.searchParams.set("destinationChainId", BASE_CHAIN_ID.toString());
        apiUrl.searchParams.set("inputToken", destinationUsdcAddress);
        apiUrl.searchParams.set("outputToken", baseUsdcAddress);
        apiUrl.searchParams.set("amount", estimatedUsdcOut.toString());

        const response = await fetch(apiUrl.toString(), { signal: controller.signal });
        if (!response.ok) throw new Error("Across quote request failed");
        const payload = await response.json();
        const now = Math.floor(Date.now() / 1000);

        const outputAmount = parseNumberishToBigInt(payload?.expectedOutputAmount ?? payload?.outputAmount);
        const bridgeFeeAmount = parseNumberishToBigInt(payload?.totalRelayFee?.total);
        const quoteTimestamp = Number(payload?.timestamp);
        const fillDeadline = Number(payload?.fillDeadline);

        if (!outputAmount || outputAmount <= 0n) throw new Error("Across quote missing output amount");
        if (bridgeFeeAmount === null || bridgeFeeAmount < 0n) throw new Error("Across quote missing bridge fee");
        if (!Number.isFinite(quoteTimestamp) || quoteTimestamp <= 0) throw new Error("Across quote missing timestamp");
        if (!Number.isFinite(fillDeadline) || fillDeadline <= quoteTimestamp) throw new Error("Across quote missing fill deadline");
        if (fillDeadline > now + BRIDGE_FILL_DEADLINE_SECONDS + 3600) {
          throw new Error("Across quote fill deadline is outside expected range");
        }

        setWithdrawBridgeQuote({
          outputAmount,
          bridgeFeeAmount,
          quoteTimestamp,
          fillDeadline,
        });
      } catch (err: any) {
        setWithdrawBridgeQuote(null);
        setWithdrawBridgeQuoteError(err?.message || "Failed to fetch Across withdrawal quote");
      } finally {
        if (!controller.signal.aborted) setIsWithdrawBridgeQuoteLoading(false);
      }
    }, 300);

    return () => {
      controller.abort();
      clearTimeout(timeout);
    };
  }, [baseUsdcAddress, canBridgeWithdrawToBase, destinationUsdcAddress, inputAmount, mode, withdrawToBase]);

  const estimatedOutput = useMemo(() => {
    if (mode === "buy") {
      if (canBridgeFromBase && bridgeQuote && sharePrice > 0) {
        return Number(formatUnits(bridgeQuote.outputAmount, 6)) / sharePrice;
      }
      if (useDirectDeposit || useDepositRouter) {
        // For direct deposit, estimate shares based on share price
        // shares = depositValue / sharePrice
        if (sharePrice > 0 && inputAmount > 0) {
          return inputAmount / sharePrice;
        }
        return 0;
      }
      if (!depositQuote) return 0;
      return Number(formatUnits(depositQuote, 18));
    }
    if (withdrawToBase && canBridgeWithdrawToBase && withdrawBridgeQuote) {
      return Number(formatUnits(withdrawBridgeQuote.outputAmount, 6));
    }
    return inputAmount * sharePrice;
  }, [
    bridgeQuote,
    canBridgeFromBase,
    canBridgeWithdrawToBase,
    depositQuote,
    inputAmount,
    mode,
    sharePrice,
    useDirectDeposit,
    useDepositRouter,
    withdrawBridgeQuote,
    withdrawToBase,
  ]);

  const { data: isPrivatePool } = useReadContract({
    address: poolAddress as `0x${string}`,
    abi: poolLogicAbi,
    functionName: "privatePool",
    chainId,
  });

  const { data: remainingCooldown } = useReadContract({
    address: poolAddress as `0x${string}`,
    abi: poolLogicAbi,
    functionName: "getExitRemainingCooldown",
    args: address ? [address as `0x${string}`] : undefined,
    chainId,
    query: {
      enabled: !!address,
    },
  });

  const { data: isDepositAsset } = useReadContract({
    address: poolManagerLogic as `0x${string}`,
    abi: poolManagerLogicAbi,
    functionName: "isDepositAsset",
    args: mode === "buy" && (canBridgeFromBase ? destinationUsdcAddress : selectedAsset)
      ? [((canBridgeFromBase ? destinationUsdcAddress : selectedAsset) as `0x${string}`)]
      : undefined,
    chainId,
    query: {
      enabled: !!poolManagerLogic && mode === "buy" && (!!selectedAsset || !!destinationUsdcAddress),
    },
  });

  const { data: isMemberAllowed } = useReadContract({
    address: poolManagerLogic as `0x${string}`,
    abi: poolManagerLogicAbi,
    functionName: "isMemberAllowed",
    args: address && mode === "buy"
      ? [address as `0x${string}`]
      : undefined,
    chainId,
    query: {
      enabled: !!poolManagerLogic && !!address && mode === "buy",
    },
  });

  const { data: depositAssets } = useReadContract({
    address: poolManagerLogic as `0x${string}`,
    abi: poolManagerLogicAbi,
    functionName: "getDepositAssets",
    chainId,
    query: {
      enabled: !!poolManagerLogic && mode === "buy",
    },
  });

  const allowedDepositAssets = useMemo(() => {
    if (mode === "buy" && bridgeAsset) return [bridgeAsset];
    if (mode !== "buy") return supportedAssets;
    if (depositAssets && depositAssets.length > 0) {
      const allowed = new Set(depositAssets.map((a) => a.toLowerCase()));
      return supportedAssets.filter((asset) => allowed.has(asset.address.toLowerCase()));
    }
    return supportedAssets;
  }, [bridgeAsset, depositAssets, mode, supportedAssets]);

  useEffect(() => {
    if (mode !== "buy") return;
    if (allowedDepositAssets.length === 0) return;
    const isSelectedAllowed = allowedDepositAssets.some(
      (asset) => asset.address.toLowerCase() === selectedAsset.toLowerCase()
    );
    if (!isSelectedAllowed) {
      setSelectedAsset(allowedDepositAssets[0].address);
    }
  }, [allowedDepositAssets, mode, selectedAsset]);

  useEffect(() => {
    if (mode !== "sell" || !canBridgeWithdrawToBase) {
      setWithdrawToBase(false);
    }
  }, [canBridgeWithdrawToBase, mode]);

  const waitForAcrossFill = async (
    originTxHash: `0x${string}`,
    originChainId: number,
    destinationChainId: number,
  ): Promise<void> => {
    for (let attempt = 0; attempt < BRIDGE_STATUS_MAX_POLLS; attempt += 1) {
      for (const statusUrl of buildAcrossStatusUrls(originTxHash, originChainId, destinationChainId)) {
        const response = await fetch(statusUrl.toString());
        if (response.ok) {
          const payload = await response.json();
          const status = normalizeAcrossStatus(payload);
          if (isAcrossFillSuccess(status)) return;
          if (isAcrossFillFailure(status)) {
            throw new Error(`Across bridge did not fill successfully (${status || "unknown status"})`);
          }
        }
      }

      await new Promise((resolve) => setTimeout(resolve, BRIDGE_STATUS_POLL_INTERVAL_MS));
    }
    throw new Error("Across bridge fill timeout. Deposit may still complete shortly.");
  };

  const handleMaxClick = () => {
    if (mode === "buy" && assetBalance) {
      setAmount(formatUnits(assetBalance.value, assetBalance.decimals));
    } else if (mode === "sell" && poolBalance) {
      setAmount(formatUnits(poolBalance.value, poolBalance.decimals));
    }
  };

  const handleSubmit = async () => {
    if (geoBlocked) {
      setError(geoBlockedReason || "Vault interactions are not available in your jurisdiction.");
      return;
    }
    if (!address || !amount || inputAmount <= 0) return;
    if (mode === "buy" && requireRiskAcknowledgement && !riskAcknowledged) {
      setError("Please acknowledge the risk disclosure before depositing.");
      return;
    }

    setError(null);
    setSuccess(null);
    setTxHash(null);

    try {
      const targetExecutionChainId = canBridgeFromBase ? BASE_CHAIN_ID : chainId;
      if (walletChainId !== targetExecutionChainId) {
        if (!switchChainAsync) {
          if (canBridgeFromBase) {
            throw new Error("Switch your wallet network to Base to continue.");
          }
          throw new Error(`Switch your wallet network to ${networkConfig.name} to continue.`);
        }
        await switchChainAsync({ chainId: targetExecutionChainId });
      }

      if (mode === "buy") {
        if (isDepositAsset === false) {
          throw new Error("Selected asset is not a valid deposit asset for this vault.");
        }
        if (isPrivatePool && isMemberAllowed === false) {
          throw new Error("This vault is private. Your address is not whitelisted.");
        }

        if (!canBridgeFromBase && !publicClient) throw new Error("Wallet client unavailable");
        if (!depositAmount) throw new Error("Invalid deposit amount");
        const submitReferralCode = pendingReferralCode;
        const shouldUseDepositRouter = canUseReferralRouter;

        if (canBridgeFromBase) {
          if (!address) throw new Error("Wallet not connected");
          if (!basePublicClient) throw new Error("Base wallet client unavailable");
          if (!baseUsdcAddress) throw new Error("Base USDC address missing");
          if (!destinationUsdcAddress) throw new Error("Arbitrum USDC address missing");
          if (!baseNetworkConfig?.acrossSpokePoolAddress) throw new Error("Base SpokePool is not configured.");
          if (!networkConfig.vaultDepositForwarderAddress) throw new Error("Vault deposit forwarder not configured.");
          if (isBridgeQuoteLoading) throw new Error("Across quote still loading. Try again in a moment.");
          if (!bridgeQuote) throw new Error(bridgeQuoteError || "Across quote unavailable for this deposit.");

          const quote = bridgeQuote;
          const now = Math.floor(Date.now() / 1000);
          if (quote.fillDeadline <= now + 30) {
            throw new Error("Across quote is stale. Please refresh and retry.");
          }
          const referralHex = submitReferralCode ?? "0x0000000000000000000000000000000000000000000000000000000000000000";
          if (!/^0x[0-9a-fA-F]{64}$/.test(referralHex)) {
            throw new Error("Invalid referral code format. Expected bytes32 hex.");
          }
          const minShares = sharePrice > 0
            ? parseUnits((Number(formatUnits(quote.outputAmount, 6)) / sharePrice).toFixed(6), 18)
            : 0n;
          const bridgeMessage = encodeAbiParameters(
            [
              { name: "vault", type: "address" },
              { name: "recipient", type: "address" },
              { name: "minShares", type: "uint256" },
              { name: "referralCode", type: "bytes32" },
            ],
            [
              poolAddress as `0x${string}`,
              address as `0x${string}`,
              minShares,
              referralHex as `0x${string}`,
            ],
          );

          setTxStatus("approving");
          const approveHash = await writeContractAsync({
            address: baseUsdcAddress,
            abi: erc20Abi,
            functionName: "approve",
            args: [baseNetworkConfig.acrossSpokePoolAddress as `0x${string}`, maxUint256],
            chainId: BASE_CHAIN_ID,
          });
          await basePublicClient.waitForTransactionReceipt({ hash: approveHash });

          setTxStatus("bridging");
          const bridgeSim = await basePublicClient.simulateContract({
            address: baseNetworkConfig.acrossSpokePoolAddress as `0x${string}`,
            abi: acrossV3SpokePoolAbi,
            functionName: "depositV3",
            args: [
              address as `0x${string}`,
              networkConfig.vaultDepositForwarderAddress as `0x${string}`,
              baseUsdcAddress,
              destinationUsdcAddress,
              depositAmount,
              quote.outputAmount,
              BigInt(ARBITRUM_CHAIN_ID),
              ZERO_ADDRESS as `0x${string}`,
              quote.quoteTimestamp,
              quote.fillDeadline,
              0,
              bridgeMessage,
            ],
            account: address as `0x${string}`,
          });

          const bridgeHash = await writeContractAsync({ ...bridgeSim.request, chainId: BASE_CHAIN_ID });
          setTxHash(bridgeHash);
          const bridgeReceipt = await basePublicClient.waitForTransactionReceipt({ hash: bridgeHash });
          if (bridgeReceipt.status === "reverted") {
            throw new Error("Bridge deposit transaction reverted on-chain");
          }

          await waitForAcrossFill(bridgeHash, BASE_CHAIN_ID, ARBITRUM_CHAIN_ID);
          setSuccess("Bridge deposit filled on Arbitrum and vault shares are being delivered.");
          setAmount("");
          onSuccess?.();
        } else if (shouldUseDepositRouter) {
          if (!networkConfig.depositRouterAddress) {
            throw new Error("Referral router is not configured for this network.");
          }
          if (!submitReferralCode) {
            throw new Error("No valid referral code found.");
          }

          // Step 1: Approve DepositRouter
          setTxStatus("approving");
          const approveHash = await writeContractAsync({
            address: selectedAsset as `0x${string}`,
            abi: erc20Abi,
            functionName: "approve",
            args: [networkConfig.depositRouterAddress as `0x${string}`, maxUint256],
            chainId,
          });
          await publicClient.waitForTransactionReceipt({ hash: approveHash });

          // Step 2: Deposit via DepositRouter with referral attribution
          setTxStatus("depositing");
          const depositSim = await publicClient.simulateContract({
            address: networkConfig.depositRouterAddress as `0x${string}`,
            abi: depositRouterAbi,
            functionName: "depositWithReferral",
            args: [
              poolAddress as `0x${string}`,
              selectedAsset as `0x${string}`,
              depositAmount,
              submitReferralCode,
              0n,
            ],
            account: address,
          });
          const depositHash = await writeContractAsync({ ...depositSim.request, chainId });
          setTxHash(depositHash);
          const depositReceipt = await publicClient.waitForTransactionReceipt({ hash: depositHash });

          if (depositReceipt.status === "reverted") {
            throw new Error("Deposit transaction reverted on-chain");
          }

          setSuccess("Deposit successful!");
          setAmount("");
          onSuccess?.();
        } else if (useDirectDeposit) {
          // Direct deposit to pool (no EasySwapper)
          // Step 1: Approve the pool to spend tokens
          setTxStatus("approving");
          const approveHash = await writeContractAsync({
            address: selectedAsset as `0x${string}`,
            abi: erc20Abi,
            functionName: "approve",
            args: [poolAddress as `0x${string}`, depositAmount],
            chainId,
          });
          await publicClient.waitForTransactionReceipt({ hash: approveHash });

          // Step 2: Direct deposit to pool
          setTxStatus("depositing");
          const depositSim = await publicClient.simulateContract({
            address: poolAddress as `0x${string}`,
            abi: poolLogicAbi,
            functionName: "deposit",
            args: [selectedAsset as `0x${string}`, depositAmount],
            account: address,
          });
          const depositHash = await writeContractAsync({ ...depositSim.request, chainId });
          setTxHash(depositHash);
          const depositReceipt = await publicClient.waitForTransactionReceipt({ hash: depositHash });

          if (depositReceipt.status === "reverted") {
            throw new Error("Deposit transaction reverted on-chain");
          }

          setSuccess("Deposit successful!");
          setAmount("");
          onSuccess?.();
        } else {
          // Use EasySwapper for deposit
          // Step 1: Approve EasySwapper
          setTxStatus("approving");
          const approveHash = await writeContractAsync({
            address: selectedAsset as `0x${string}`,
            abi: erc20Abi,
            functionName: "approve",
            args: [networkConfig.easySwapperV2Address as `0x${string}`, maxUint256],
            chainId,
          });
          await publicClient.waitForTransactionReceipt({ hash: approveHash });

          // Step 2: Deposit via EasySwapper
          setTxStatus("depositing");
          const depositArgs = [
            poolAddress as `0x${string}`,
            selectedAsset as `0x${string}`,
            depositAmount,
            expectedAmountReceived,
          ] as const;
          const depositSim = await publicClient.simulateContract({
            address: networkConfig.easySwapperV2Address as `0x${string}`,
            abi: easySwapperV2Abi,
            functionName: "deposit",
            args: depositArgs,
            account: address,
          });
          const depositHash = await writeContractAsync({ ...depositSim.request, chainId });
          setTxHash(depositHash);
          const depositReceipt = await publicClient.waitForTransactionReceipt({ hash: depositHash });

          if (depositReceipt.status === "reverted") {
            throw new Error("Deposit transaction reverted on-chain");
          }

          setSuccess("Deposit successful!");
          setAmount("");
          onSuccess?.();
        }
      } else {
        // Withdraw
        if (remainingCooldown && remainingCooldown > 0n) {
          const seconds = Number(remainingCooldown);
          const minutes = Math.ceil(seconds / 60);
          const hours = Math.floor(minutes / 60);
          const mins = minutes % 60;
          const eta = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
          throw new Error(`Withdrawal locked. Available in ~${eta}.`);
        }
        const withdrawAmount = parseUnits(amount, 18); // Pool tokens are 18 decimals
        if (!publicClient) throw new Error("Wallet client unavailable");

        if (withdrawToBase && canBridgeWithdrawToBase) {
          if (!networkConfig.vaultWithdrawAndBridgeAddress) throw new Error("Withdraw bridge contract not configured.");
          if (!destinationUsdcAddress || !baseUsdcAddress) throw new Error("USDC addresses not configured.");
          if (isWithdrawBridgeQuoteLoading) throw new Error("Across withdrawal quote still loading.");
          if (!withdrawBridgeQuote) throw new Error(withdrawBridgeQuoteError || "Across withdrawal quote unavailable.");

          const now = Math.floor(Date.now() / 1000);
          if (withdrawBridgeQuote.fillDeadline <= now + 30) {
            throw new Error("Across quote is stale. Please refresh and retry.");
          }

          const estimatedUsdcOut = parseUnits(inputAmount.toFixed(6), 6);
          const minUsdcOut = (estimatedUsdcOut * BigInt(10_000 - slippageBps)) / 10_000n;

          setTxStatus("approving");
          const approveHash = await writeContractAsync({
            address: poolAddress as `0x${string}`,
            abi: erc20Abi,
            functionName: "approve",
            args: [networkConfig.vaultWithdrawAndBridgeAddress as `0x${string}`, maxUint256],
            chainId: ARBITRUM_CHAIN_ID,
          });
          await publicClient.waitForTransactionReceipt({ hash: approveHash });

          setTxStatus("bridging");
          const withdrawBridgeSim = await publicClient.simulateContract({
            address: networkConfig.vaultWithdrawAndBridgeAddress as `0x${string}`,
            abi: vaultWithdrawAndBridgeAbi,
            functionName: "withdrawAndBridge",
            args: [
              poolAddress as `0x${string}`,
              withdrawAmount,
              address as `0x${string}`,
              minUsdcOut,
              withdrawBridgeQuote.outputAmount,
              withdrawBridgeQuote.quoteTimestamp,
              withdrawBridgeQuote.fillDeadline,
            ],
            account: address,
          });
          const withdrawBridgeHash = await writeContractAsync({ ...withdrawBridgeSim.request, chainId: ARBITRUM_CHAIN_ID });
          setTxHash(withdrawBridgeHash);
          const withdrawBridgeReceipt = await publicClient.waitForTransactionReceipt({ hash: withdrawBridgeHash });
          if (withdrawBridgeReceipt.status === "reverted") {
            throw new Error("Withdraw-and-bridge transaction reverted on-chain");
          }

          await waitForAcrossFill(withdrawBridgeHash, ARBITRUM_CHAIN_ID, BASE_CHAIN_ID);
          setSuccess("Withdrawal bridged to Base and USDC delivery confirmed.");
          setAmount("");
          onSuccess?.();
        } else {
          setTxStatus("withdrawing");
          if (!publicClient) throw new Error("Wallet client unavailable");
          const withdrawSim = await publicClient.simulateContract({
            address: poolAddress as `0x${string}`,
            abi: poolLogicAbi,
            functionName: "withdraw",
            args: [withdrawAmount],
            account: address,
          });
          const withdrawHash = await writeContractAsync({ ...withdrawSim.request, chainId });
          setTxHash(withdrawHash);
          if (!publicClient) throw new Error("Wallet client unavailable");
          const withdrawReceipt = await publicClient.waitForTransactionReceipt({ hash: withdrawHash });

          if (withdrawReceipt.status === "reverted") {
            throw new Error("Withdrawal transaction reverted on-chain");
          }

          setSuccess("Withdrawal successful!");
          setAmount("");
          onSuccess?.();
        }
      }
    } catch (err: any) {
      setError(err?.message || "Transaction failed");
    } finally {
      setTxStatus("idle");
    }
  };

  if (!isWalletReady) {
    return (
      <div className="border border-border rounded-xl p-5 space-y-4">
        <h3 className="text-lg font-semibold">Buy/Sell</h3>
        {pendingReferralCode && (
          <div className="rounded-xl border border-accent/30 bg-accent/10 px-4 py-3 text-xs">
            <div className="font-medium text-accent2">Pending referral code detected</div>
            <div className="font-mono mt-1 text-foreground/80">
              {pendingReferralCode.slice(0, 10)}…{pendingReferralCode.slice(-6)}
            </div>
            <div className="text-muted mt-1.5">
              Your deposit will attribute to this referrer. No impact on your returns.
            </div>
          </div>
        )}
        <div className="text-center py-8 text-muted space-y-3">
          <p>Connect your wallet to invest</p>
          <button
            type="button"
            onClick={() => void openWalletModal()}
            className="btn-primary px-5 py-2 rounded-full"
          >
            {isConnectionPending ? "Connecting Wallet..." : "Connect Wallet"}
          </button>
        </div>
      </div>
    );
  }

  const txExplorer = canBridgeFromBase
    ? (baseNetworkConfig?.blockExplorer || networkConfig.blockExplorer)
    : networkConfig.blockExplorer;

  return (
    <div className="border border-border rounded-xl p-5 space-y-4">
      <h3 className="text-lg font-semibold">Buy/Sell</h3>

      {/* Mode Toggle */}
      <div className="flex rounded-lg bg-surface p-1">
        <button
          onClick={() => setMode("buy")}
          className={`touch-target flex-1 min-h-[44px] py-2 px-4 rounded-md text-sm font-medium transition-colors ${mode === "buy"
            ? "bg-green-500/20 text-green-400"
            : "text-muted hover:text-foreground"
            }`}
        >
          Buy
        </button>
        <button
          onClick={() => setMode("sell")}
          className={`touch-target flex-1 min-h-[44px] py-2 px-4 rounded-md text-sm font-medium transition-colors ${mode === "sell"
            ? "bg-red-500/20 text-red-400"
            : "text-muted hover:text-foreground"
            }`}
        >
          Sell
        </button>
      </div>

      {/* Send Section */}
      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-muted">Send</span>
          <span className="text-muted">
            Balance: {mode === "buy"
              ? (assetBalance ? formatUnits(assetBalance.value, assetBalance.decimals).slice(0, 10) : "0")
              : (poolBalance ? formatUnits(poolBalance.value, poolBalance.decimals).slice(0, 10) : "0")
            }
          </span>
        </div>

        <div className="bg-surface rounded-lg p-3 space-y-2">
          {mode === "buy" && (
            <>
              {canBridgeFromBase ? (
                <div className="w-full text-sm font-semibold">{activeAssetSymbol}</div>
              ) : (
                <select
                  value={selectedAsset}
                  onChange={(e) => setSelectedAsset(e.target.value)}
                  className="w-full bg-transparent border-none text-sm font-semibold focus:outline-none"
                >
                  {allowedDepositAssets.map((asset) => (
                    <option key={asset.address} value={asset.address} className="bg-gray-800">
                      {asset.symbol}
                    </option>
                  ))}
                </select>
              )}
              {allowedDepositAssets.length === 0 && (
                <div className="text-xs text-red-300">
                  No deposit assets configured for this vault.
                </div>
              )}
              <div className="flex items-start gap-2 text-xs text-muted">
                <InfoTooltip
                  content={canBridgeFromBase
                    ? "Bridge deposit uses Across to send Base USDC to Arbitrum, then mints vault shares via VaultDepositForwarder."
                    : useDirectDeposit
                    ? "Direct deposit to vault. Only the selected asset will be deposited."
                    : "EasySwapper auto-converts your deposit asset into vault shares. Slippage and swap fees apply."}
                />
                <span>
                  Vault managers choose which tokens can be deposited directly.{" "}
                  {canBridgeFromBase
                    ? "Bridge route active: Base USDC -> Across -> Arbitrum vault shares."
                    : useDepositRouter
                    ? "DepositRouter route is active for your pending referral code."
                    : useDirectDeposit
                    ? "Direct deposit to vault. Only the selected asset will be deposited."
                    : "EasySwapper auto-converts your deposit asset into vault shares. Slippage and swap fees apply."}
                </span>
              </div>
              {pendingReferralCode && (
                <div className="rounded-xl border border-accent/30 bg-accent/10 px-4 py-3 text-xs">
                  <div className="font-medium text-accent2">Pending referral code detected</div>
                  <div className="font-mono mt-1 text-foreground/80">
                    {pendingReferralCode.slice(0, 10)}…{pendingReferralCode.slice(-6)}
                  </div>
                  {canBridgeFromBase ? (
                    <div className="text-muted mt-1.5">
                      Referral code will be forwarded in the bridge message and attributed on Arbitrum.
                    </div>
                  ) : !networkConfig.depositRouterAddress ? (
                    <div className="text-muted mt-1.5">
                      This network has no DepositRouter configured yet, so referral attribution will be skipped.
                    </div>
                  ) : !referralRegistryAddress ? (
                    <div className="text-muted mt-1.5">
                      Referral registry is not configured on this network, so attribution will be skipped.
                    </div>
                  ) : !isReferralCodeRegistered ? (
                    <div className="text-muted mt-1.5">
                      This referral code is not registered on {networkConfig.name}, so attribution will be skipped.
                    </div>
                  ) : isReferralCodeFrozen === true ? (
                    <div className="text-muted mt-1.5">
                      This referral code has been frozen by admin and attribution will be skipped.
                    </div>
                  ) : isDepositRouterHandler === false ? (
                    <div className="text-muted mt-1.5">
                      DepositRouter is not authorized in the registry yet, so attribution will be skipped.
                    </div>
                  ) : (
                    <div className="text-muted mt-1.5">
                      Your deposit will attribute to this referrer. No impact on your returns.
                    </div>
                  )}
                </div>
              )}
            </>
          )}
          {mode === "sell" && (
            <div className="space-y-2">
              <div className="text-sm font-semibold">{poolSymbol}</div>
              {canBridgeWithdrawToBase && (
                <label className="flex items-center justify-between text-xs text-muted">
                  <span>Receive on Base</span>
                  <input
                    type="checkbox"
                    checked={withdrawToBase}
                    onChange={(e) => setWithdrawToBase(e.target.checked)}
                    className="h-4 w-4 rounded border-border bg-background text-accent focus:ring-accent"
                  />
                </label>
              )}
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="flex-1 min-w-0 bg-transparent text-2xl font-bold focus:outline-none"
            />
            <button
              onClick={handleMaxClick}
              className="touch-target shrink-0 min-h-[44px] px-3 py-2 text-xs rounded bg-surface-active hover:bg-surface-active transition-colors"
            >
              MAX
            </button>
          </div>

          {mode === "buy" && inputAmount > 0 && (
            <div className="text-sm text-muted">
              ≈ ${(inputAmount * (canBridgeFromBase ? 1 : (assetPriceUsd || 0))).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          )}
        </div>
      </div>

      {/* Arrow */}
      <div className="flex justify-center">
        <div className="p-2 rounded-full bg-surface">
          <svg className="w-5 h-5 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
          </svg>
        </div>
      </div>

      {/* Receive Section */}
      <div className="space-y-2">
        <div className="text-sm text-muted">Receive (estimated)</div>
        <div className="bg-surface rounded-lg p-3">
          <div className="text-sm font-semibold">
            {mode === "buy" ? poolSymbol : "Multiple Assets"}
          </div>
          <div className="text-2xl font-bold">
            {estimatedOutput > 0
              ? estimatedOutput.toLocaleString(undefined, { maximumFractionDigits: 4 })
              : "0.00"
            }
          </div>
          {mode === "sell" && estimatedOutput > 0 && (
            <div className="text-sm text-muted">
              ≈ ${estimatedOutput.toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </div>
          )}
        </div>
      </div>

      {/* Trade Details */}
      <button
        onClick={() => setShowDetails(!showDetails)}
        className="touch-target w-full min-h-[44px] flex items-center justify-between text-sm text-muted hover:text-foreground transition-colors"
      >
        <span>Trade Details</span>
        <svg
          className={`w-4 h-4 transition-transform ${showDetails ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {showDetails && (
        <div className="text-sm space-y-1 text-muted bg-surface rounded-lg p-3">
          <div className="flex justify-between">
            <span>Share Price</span>
            <span>${sharePrice.toFixed(4)}</span>
          </div>
          <div className="flex justify-between">
            <span>Slippage Tolerance</span>
            <span>{(slippageBps / 100).toFixed(2)}%</span>
          </div>
          {mode === "buy" && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted">Set Slippage</span>
              <select
                value={slippageBps}
                onChange={(e) => setSlippageBps(Number(e.target.value))}
                className="touch-target min-h-[44px] bg-transparent border border-border rounded-md px-3 py-2 text-sm"
              >
                <option value={10} className="bg-gray-800">0.10%</option>
                <option value={50} className="bg-gray-800">0.50%</option>
                <option value={100} className="bg-gray-800">1.00%</option>
                <option value={200} className="bg-gray-800">2.00%</option>
              </select>
            </div>
          )}
          <div className="flex justify-between">
            <span>Network</span>
            <span>{networkConfig.name}</span>
          </div>
          {canBridgeFromBase && (
            <>
              <div className="flex justify-between">
                <span>Bridge Route</span>
                <span>Base -> Arbitrum</span>
              </div>
              <div className="flex justify-between">
                <span>Bridge Fee (est.)</span>
                <span>
                  {bridgeQuote
                    ? `${Number(formatUnits(bridgeQuote.bridgeFeeAmount, 6)).toFixed(4)} USDC`
                    : isBridgeQuoteLoading
                      ? "Fetching..."
                      : bridgeQuoteError
                        ? "Unavailable"
                        : "Estimating..."}
                </span>
              </div>
              {bridgeQuoteError && (
                <div className="text-red-300">
                  Quote error: {bridgeQuoteError}
                </div>
              )}
              <div className="flex justify-between">
                <span>ETA</span>
                <span>~1-4 min</span>
              </div>
            </>
          )}
          {mode === "sell" && withdrawToBase && canBridgeWithdrawToBase && (
            <>
              <div className="flex justify-between">
                <span>Bridge Route</span>
                <span>Arbitrum -> Base</span>
              </div>
              <div className="flex justify-between">
                <span>Bridge Fee (est.)</span>
                <span>
                  {withdrawBridgeQuote
                    ? `${Number(formatUnits(withdrawBridgeQuote.bridgeFeeAmount, 6)).toFixed(4)} USDC`
                    : isWithdrawBridgeQuoteLoading
                      ? "Fetching..."
                      : withdrawBridgeQuoteError
                        ? "Unavailable"
                        : "Estimating..."}
                </span>
              </div>
              {withdrawBridgeQuoteError && (
                <div className="text-red-300">
                  Quote error: {withdrawBridgeQuoteError}
                </div>
              )}
              <div className="flex justify-between">
                <span>ETA</span>
                <span>~1-4 min</span>
              </div>
            </>
          )}
          {remainingCooldown && remainingCooldown > 0n && (
            <div className="flex justify-between text-red-300">
              <span>Withdraw Cooldown</span>
              <span>
                {Math.ceil(Number(remainingCooldown) / 60)} min remaining
              </span>
            </div>
          )}
        </div>
      )}

      {/* Error/Success Messages */}
      {mode === "buy" && requireRiskAcknowledgement && !riskAcknowledged && (
        <div className="text-xs text-violet-700 dark:text-violet-300 bg-violet-500/10 border border-violet-500/30 rounded-lg p-3">
          Please acknowledge the risk disclosure to enable deposits.
        </div>
      )}
      {geoBlocked && (
        <div className="text-xs text-red-300 bg-red-500/15 rounded-lg p-3">
          {geoBlockedReason || "Vault interactions are not available in your jurisdiction."}
        </div>
      )}
      {txStatus !== "idle" && (
        <div className="text-sm text-blue-300 bg-blue-400/10 rounded-lg p-3">
          {txStatus === "approving" && "Approving token spend..."}
          {txStatus === "depositing" && "Deposit submitted. Waiting for confirmation..."}
          {txStatus === "bridging" && (mode === "sell" && withdrawToBase
            ? "Withdraw-and-bridge submitted. Waiting for Arbitrum confirmation..."
            : "Bridge deposit submitted. Waiting for Base confirmation...")}
          {txStatus === "withdrawing" && "Withdrawal submitted. Waiting for confirmation..."}
          {txHash && (
            <div className="mt-2">
              <a
                href={`${txExplorer}/tx/${txHash}`}
                target="_blank"
                rel="noreferrer"
                className="text-accent2 hover:underline"
              >
                View on Explorer
              </a>
            </div>
          )}
        </div>
      )}
      {error && (
        <div className="text-sm text-red-400 bg-red-400/10 rounded-lg p-3">
          {error}
          {txHash && (
            <div className="mt-2">
              <a
                href={`${txExplorer}/tx/${txHash}`}
                target="_blank"
                rel="noreferrer"
                className="text-red-300 hover:underline"
              >
                View failed transaction
              </a>
            </div>
          )}
        </div>
      )}
      {success && (
        <div className="text-sm text-green-400 bg-green-400/10 rounded-lg p-3">
          {success}
        </div>
      )}

      {/* Risk Acknowledgement Checkbox - Only shown for buy mode */}
      {mode === "buy" && requireRiskAcknowledgement && (
        <label className="flex items-start gap-3 cursor-pointer group">
          <input
            type="checkbox"
            checked={riskAcknowledged}
            onChange={(e) => {
              onRiskAcknowledgedChange?.(e.target.checked);
            }}
            className="mt-1 w-4 h-4 rounded border-border bg-background text-accent focus:ring-accent focus:ring-offset-0"
          />
          <span className="text-sm text-muted group-hover:text-foreground transition-colors">
            I understand and accept these risks
          </span>
        </label>
      )}

      {/* Action Button */}
      <button
        onClick={handleSubmit}
        disabled={
          isPending ||
          txStatus !== "idle" ||
          !amount ||
          inputAmount <= 0 ||
          (canBridgeFromBase && (isBridgeQuoteLoading || !bridgeQuote || !!bridgeQuoteError)) ||
          (mode === "sell" && withdrawToBase && canBridgeWithdrawToBase
            && (isWithdrawBridgeQuoteLoading || !withdrawBridgeQuote || !!withdrawBridgeQuoteError)) ||
          (mode === "buy" && requireRiskAcknowledgement && !riskAcknowledged) ||
          geoBlocked
        }
        className={`touch-target w-full min-h-[44px] py-3 px-4 rounded-lg font-semibold transition-colors ${mode === "buy"
          ? "bg-green-500 hover:bg-green-600 disabled:bg-green-500/50"
          : "bg-red-500 hover:bg-red-600 disabled:bg-red-500/50"
          } disabled:cursor-not-allowed`}
      >
        {isPending || txStatus !== "idle"
          ? "Processing..."
          : mode === "buy"
            ? canBridgeFromBase
              ? "Deposit from Base"
              : "Buy"
            : withdrawToBase && canBridgeWithdrawToBase
              ? "Withdraw to Base"
              : "Sell"
        }
      </button>
    </div>
  );
}
