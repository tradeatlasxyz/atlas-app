"use client";

import { useState, useCallback, useEffect } from "react";
import { usePublicClient, useSwitchChain, useChainId } from "wagmi";
import { useRouter } from "next/navigation";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { decodeEventLog, encodeFunctionData } from "viem";
import { StepIndicator } from "./StepIndicator";
import { VaultInfoStep, type VaultInfoData, type StrategyOption } from "./VaultInfoStep";
import { VaultAssetsStep, type Asset } from "./VaultAssetsStep";
import { VaultPreviewStep } from "./VaultPreviewStep";
import { VaultTradingSetup } from "./VaultTradingSetup";
import { type NetworkConfig, networks } from "@/config/networks";
import { poolFactoryAbi, poolFactoryArbitrumAbi, poolLogicAbi } from "@/lib/abi";
import { useToast } from "./toast";
import { type VaultInitialData, storeStrategyVaultMapping } from "@/lib/vault-helpers";
import { fetchStrategyDiscoveries } from "@/lib/strategy-discovery";
import { useWalletConnectionState } from "@/hooks/useWalletConnectionState";

interface CreateVaultModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedNetwork: number;
  /** Optional initial data to pre-fill the vault creation form (e.g., from strategy deployment) */
  initialData?: VaultInitialData;
  /** Callback when vault is successfully created */
  onVaultCreated?: (vaultAddress: string, strategyId?: string) => void;
}

const steps = [
  { id: 1, label: "Vault Info" },
  { id: 2, label: "Assets" },
  { id: 3, label: "Preview" },
  { id: 4, label: "Trading Setup" },
];

export function CreateVaultModal({
  isOpen,
  onClose,
  selectedNetwork,
  initialData,
  onVaultCreated,
}: CreateVaultModalProps) {
  const { address, isConnectedStrict, walletClient } = useWalletConnectionState();
  const publicClient = usePublicClient();
  const [isPending, setIsPending] = useState(false);
  const router = useRouter();
  const queryClient = useQueryClient();
  const { Toast, push, clear } = useToast();
  const connectedChainId = useChainId();
  const { switchChainAsync, isPending: isSwitching } = useSwitchChain();
  
  const [currentStep, setCurrentStep] = useState(1);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  
  // Created vault info for trading setup step
  const [createdVaultAddress, setCreatedVaultAddress] = useState<string | null>(null);
  const [poolManagerLogicAddress, setPoolManagerLogicAddress] = useState<string | null>(null);

  // Vault info state
  const [vaultInfo, setVaultInfo] = useState<VaultInfoData>({
    vaultName: "",
    vaultSymbol: "",
    managerName: "",
    managerAddress: address || "",
    isPrivate: false,
    performanceFee: 0,
    managementFee: 0,
    entryFee: 0,
    exitFee: 0,
  });

  // Strategy selection state (only used when no initialData.strategyId)
  const [selectedStrategyId, setSelectedStrategyId] = useState<string>("");

  // Fetch available strategies for linking
  const { data: strategiesData, isLoading: isLoadingStrategies } = useQuery({
    queryKey: ["strategiesForVault"],
    queryFn: async () => {
      const response = await fetchStrategyDiscoveries({ limit: 50, sort: "latest" });
      return response.strategies.map((s): StrategyOption => ({
        id: s.id,
        name: s.name,
        asset: s.asset,
        timeframe: s.timeframe,
      }));
    },
    enabled: isOpen && !initialData?.strategyId, // Only fetch if no pre-set strategy
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });

  const getErrorDetails = (err: unknown) => {
    if (!err || typeof err !== "object") return null;
    const anyErr = err as {
      data?: string;
      cause?: { data?: string; metaMessages?: string[] };
      metaMessages?: string[];
    };
    const data = anyErr.data || anyErr.cause?.data;
    const meta = anyErr.cause?.metaMessages || anyErr.metaMessages;
    const details = [
      data ? `data=${data}` : null,
      meta && meta.length ? `meta=${meta.join(" ")}` : null,
    ].filter(Boolean);
    return details.length ? details.join(" | ") : null;
  };

  const getErrorMessage = (err: unknown) => {
    if (!err) return "Failed to create vault";
    if (typeof err === "string") return err;
    if (typeof err === "object") {
      const anyErr = err as {
        shortMessage?: string;
        message?: string;
        cause?: { shortMessage?: string; message?: string; metaMessages?: string[] };
        metaMessages?: string[];
      };
      return (
        anyErr.shortMessage ||
        anyErr.cause?.shortMessage ||
        anyErr.cause?.metaMessages?.join(" ") ||
        anyErr.metaMessages?.join(" ") ||
        anyErr.message ||
        anyErr.cause?.message ||
        "Failed to create vault"
      );
    }
    return "Failed to create vault";
  };

  const networkConfig = networks[selectedNetwork];
  const isWrongNetwork = isConnectedStrict && connectedChainId !== selectedNetwork;

  const resolveChainSlug = (chainId: number, networkName?: string) => {
    if (chainId === 42161) return "arbitrum";
    if (chainId === 8453) return "base";
    return networkName ? networkName.toLowerCase() : "arbitrum";
  };

  const registerVaultWithBackend = useCallback(
    async (vaultAddress: string) => {
      const chain = resolveChainSlug(selectedNetwork, networkConfig?.name);
      const payload: Record<string, string | number> = {
        address: vaultAddress,
        name: vaultInfo.vaultName || "Atlas Vault",
        chain,
      };

      // Use initialData.strategyId if provided, otherwise use selectedStrategyId
      const strategyToLink = initialData?.strategyId || selectedStrategyId;
      if (strategyToLink) {
        const trimmed = strategyToLink.trim();
        if (/^\d+$/.test(trimmed)) {
          payload.strategy_id = Number(trimmed);
        } else {
          payload.strategy_slug = trimmed;
        }
      }

      try {
        const res = await fetch("/api/admin/vaults/register", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const text = await res.text();
          console.warn("Vault registration failed:", res.status, text);
          push("Vault created, but backend registration failed.", "info");
          return;
        }
        const strategyLinked = Boolean(strategyToLink);
        push(
          strategyLinked
            ? "Vault registered and linked to strategy."
            : "Vault registered with backend.",
          "success"
        );
      } catch (err) {
        console.warn("Vault registration error:", err);
        push("Vault created, but backend registration failed.", "info");
      }
    },
    [initialData?.strategyId, selectedStrategyId, networkConfig?.name, selectedNetwork, vaultInfo.vaultName, push],
  );

  // Selected assets state
  const [selectedAssets, setSelectedAssets] = useState<string[]>([]);
  const [selectedGmxMarkets, setSelectedGmxMarkets] = useState<string[]>([]);

  // Update manager address when wallet changes
  useEffect(() => {
    if (address) {
      setVaultInfo((prev) => ({ ...prev, managerAddress: address }));
    }
  }, [address]);

  // Reset state when modal opens, and apply initialData if provided
  useEffect(() => {
    if (isOpen) {
      setCurrentStep(1);
      setStatus(null);
      setError(null);
      setTxHash(null);
      setSelectedStrategyId(""); // Reset strategy selection

      // Apply initialData if provided (e.g., from strategy deployment)
      if (initialData) {
        setVaultInfo((prev) => ({
          ...prev,
          vaultName: initialData.vaultName || prev.vaultName,
          vaultSymbol: initialData.vaultSymbol || prev.vaultSymbol,
        }));
        if (initialData.selectedAssets && initialData.selectedAssets.length > 0) {
          setSelectedAssets(initialData.selectedAssets);
        }
        setSelectedGmxMarkets([]);
      } else {
        // Reset to defaults when no initialData
        setVaultInfo({
          vaultName: "",
          vaultSymbol: "",
          managerName: "",
          managerAddress: address || "",
          isPrivate: false,
          performanceFee: 0,
          managementFee: 0,
          entryFee: 0,
          exitFee: 0,
        });
        setSelectedAssets([]);
        setSelectedGmxMarkets([]);
      }
    }
  }, [isOpen, initialData, address]);

  const handleVaultInfoChange = useCallback((data: Partial<VaultInfoData>) => {
    setVaultInfo((prev) => ({ ...prev, ...data }));
  }, []);

  const handleAssetsChange = useCallback((addresses: string[]) => {
    const maxAssets = networkConfig?.maxSupportedAssets || 12;
    const allowed = Math.max(0, maxAssets - selectedGmxMarkets.length);
    setSelectedAssets(addresses.slice(0, allowed));
  }, [networkConfig, selectedGmxMarkets.length]);

  const gmxMarkets = networkConfig?.gmxMarkets || [];
  const maxAssets = networkConfig?.maxSupportedAssets || 12;
  const totalSelectedAssets = selectedAssets.length + selectedGmxMarkets.length;

  // Find WETH address in available assets (required for GMX execution fees)
  const wethAsset = networkConfig?.assets.find(
    (a) => a.symbol === "WETH" || a.symbol.toUpperCase() === "WETH"
  );

  const toggleGmxMarket = (address: string) => {
    setError(null);
    setSelectedGmxMarkets((prev) => {
      if (prev.includes(address)) {
        return prev.filter((a) => a !== address);
      }
      if (totalSelectedAssets >= maxAssets) {
        setError(`Max ${maxAssets} assets allowed`);
        return prev;
      }
      // Auto-add WETH when first GMX market is selected (required for execution fees)
      if (prev.length === 0 && wethAsset && !selectedAssets.includes(wethAsset.address)) {
        // Check if we have room for both WETH and the market
        if (totalSelectedAssets + 1 >= maxAssets) {
          setError(`Max ${maxAssets} assets allowed. WETH is required for GMX trading.`);
          return prev;
        }
        setSelectedAssets((assets) => [...assets, wethAsset.address]);
      }
      return [...prev, address];
    });
  };

  const handleNext = () => {
    if (currentStep === 1) {
      // Validate step 1
      if (!vaultInfo.vaultName || !vaultInfo.vaultSymbol || !vaultInfo.managerName) {
        setError("Please fill in all required fields");
        return;
      }
      setError(null);
      setCurrentStep(2);
    } else if (currentStep === 2) {
      // Validate step 2
      if (totalSelectedAssets === 0) {
        setError("Please select at least one asset");
        return;
      }
      if (totalSelectedAssets > (networkConfig?.maxSupportedAssets || 12)) {
        setError(`Max ${networkConfig?.maxSupportedAssets || 12} assets allowed`);
        return;
      }
      const depositAssetCount = selectedAssets.filter((addr) => {
        const meta = networkConfig?.assets.find((a) => a.address === addr);
        return meta?.isDeposit;
      }).length;
      if (depositAssetCount === 0) {
        setError("At least one deposit-enabled asset is required");
        return;
      }
      setError(null);
      setCurrentStep(3);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
      setError(null);
    }
  };

  const handleCreate = async () => {
    if (!isConnectedStrict || !address || !networkConfig) {
      setError("Please connect your wallet");
      return;
    }

    if (!walletClient) {
      setError("Wallet not connected");
      return;
    }

    if (!publicClient) {
      setError("Network not available");
      return;
    }

    try {
      setStatus("Creating vault...");
      setError(null);
      setIsPending(true);

      // Convert fees to basis points (multiply by 100 for percentage to bps)
      const perfFeeBps = Math.round(vaultInfo.performanceFee * 100);
      const mgmtFeeBps = Math.round(vaultInfo.managementFee * 100);

      if (totalSelectedAssets === 0) {
        setError("Select at least one asset");
        setIsPending(false);
        return;
      }
      if (totalSelectedAssets > networkConfig.maxSupportedAssets) {
        setError(`Max ${networkConfig.maxSupportedAssets} assets`);
        setIsPending(false);
        return;
      }

      const baseAssets = selectedAssets.map((addr) => {
        const meta = networkConfig.assets.find((a) => a.address === addr);
        return {
          asset: addr as `0x${string}`,
          isDeposit: meta?.isDeposit ?? false,
        };
      });
      const gmxAssets = selectedGmxMarkets.map((addr) => ({
        asset: addr as `0x${string}`,
        isDeposit: false,
      }));
      const assetsMap = new Map<string, { asset: `0x${string}`; isDeposit: boolean }>();
      for (const asset of [...baseAssets, ...gmxAssets]) {
        if (!assetsMap.has(asset.asset.toLowerCase())) {
          assetsMap.set(asset.asset.toLowerCase(), asset);
        }
      }
      const assets = Array.from(assetsMap.values());

      if (!assets.some((a) => a.isDeposit)) {
        setError("At least one deposit-enabled asset is required");
        setIsPending(false);
        return;
      }

      // Both Atlas factories (Base and Arbitrum) use 8-param createFund
      // Note: dHEDGE Arbitrum factory uses 10 params, but Atlas factory uses 8 params
      const createFundArgs = [
        vaultInfo.isPrivate,
        address as `0x${string}`,
        vaultInfo.managerName,
        vaultInfo.vaultName,
        vaultInfo.vaultSymbol,
        BigInt(perfFeeBps),
        BigInt(mgmtFeeBps),
        assets,
      ] as const;

      const factoryAbi = poolFactoryAbi;
      const data = encodeFunctionData({
        abi: poolFactoryAbi,
        functionName: "createFund",
        args: createFundArgs,
      });

      // Send transaction directly using wallet client - bypasses simulation
      // This is necessary because createFund uses CREATE opcode which many RPCs
      // don't simulate correctly in eth_call
      const txHashValue = await walletClient.sendTransaction({
        to: networkConfig.factoryAddress as `0x${string}`,
        data,
        gas: 7_000_000n,
      });

      setTxHash(txHashValue);
      setStatus("Waiting for confirmation...");

      // Wait for receipt and extract the created fund address
      const receipt = await publicClient.waitForTransactionReceipt({ hash: txHashValue });
      
      const factoryAddress = networkConfig.factoryAddress.toLowerCase() as `0x${string}`;
      
      // Helper function to extract fund address from event logs
      const extractFundAddressFromLogs = (): string | null => {
        // First, try to find FundCreated event from the factory contract
        for (const log of receipt.logs) {
          // Only decode logs from the factory contract address
          if (log.address.toLowerCase() !== factoryAddress) {
            continue;
          }
          
          try {
            const decoded = decodeEventLog({
              abi: factoryAbi,
              data: log.data,
              topics: log.topics,
            });
            
            if (decoded.eventName === "FundCreated" && decoded.args) {
              const address = (decoded.args as { fundAddress: string }).fundAddress;
              console.log("Found fundAddress from FundCreated event:", address);
              return address;
            }
          } catch (err) {
            // Log decoding errors for debugging, but continue searching
            console.debug("Failed to decode log:", err);
          }
        }
        return null;
      };

      // Helper function to extract fund address from contract creation
      const extractFundAddressFromCreation = (): string | null => {
        // Check if the transaction created a new contract
        // The createFund function returns the fund address, but we can't access it directly
        // However, we can check if receipt.contractAddress exists (though it won't for factory pattern)
        // For factory pattern, the fund is created via CREATE2, so we need the event
        return null;
      };

      // Try multiple methods to extract fund address
      let fundAddress: string | null = null;
      
      // Method 1: Extract from FundCreated event (primary method)
      fundAddress = extractFundAddressFromLogs();
      
      // Method 2: Fallback - try decoding with the other ABI if primary method failed
      if (!fundAddress) {
        console.warn("FundCreated event not found with primary ABI, attempting fallback with alternate ABI");
        const alternateAbi = factoryAbi === poolFactoryAbi ? poolFactoryArbitrumAbi : poolFactoryAbi;
        
        for (const log of receipt.logs) {
          if (log.address.toLowerCase() === factoryAddress) {
            try {
              const decoded = decodeEventLog({
                abi: alternateAbi,
                data: log.data,
                topics: log.topics,
              });
              if (decoded.eventName === "FundCreated" && decoded.args) {
                const address = (decoded.args as { fundAddress: string }).fundAddress;
                console.log("Found fundAddress via fallback decoding with alternate ABI:", address);
                fundAddress = address;
                break;
              }
            } catch {
              // Continue trying
            }
          }
        }
      }

      clear();
      push(`Vault "${vaultInfo.vaultName}" created successfully!`, "success");
      setIsPending(false);
      
      // Move to trading setup step
      if (fundAddress) {
        // Store strategy-vault mapping if this vault was created from a strategy
        if (initialData?.strategyId) {
          storeStrategyVaultMapping(initialData.strategyId, fundAddress);
        }

        await registerVaultWithBackend(fundAddress);

        // Call the onVaultCreated callback if provided
        if (onVaultCreated) {
          onVaultCreated(fundAddress, initialData?.strategyId);
        }

        // Invalidate queries to refresh "My Vaults" section
        queryClient.invalidateQueries({ queryKey: ["managedPools"] });
        queryClient.invalidateQueries({ queryKey: ["pools"] });
        
        // Get poolManagerLogic address for trading setup
        try {
          const poolManagerLogic = await publicClient.readContract({
            address: fundAddress as `0x${string}`,
            abi: poolLogicAbi,
            functionName: "poolManagerLogic",
          }) as string;
          setPoolManagerLogicAddress(poolManagerLogic);
        } catch (err) {
          console.error("Failed to get poolManagerLogic:", err);
        }
        
        // Store vault address and move to trading setup step
        setCreatedVaultAddress(fundAddress);
        setCurrentStep(4);
        setStatus(null);
      } else {
        // If we couldn't extract the fund address, show transaction hash with link
        const blockExplorerUrl = networkConfig.blockExplorer || "https://basescan.org";
        const txUrl = `${blockExplorerUrl}/tx/${txHashValue}`;
        
        setStatus(
          `Vault created! Transaction: ${txHashValue.slice(0, 10)}...${txHashValue.slice(-8)}`
        );
        
        // Show error message (transaction link will be displayed in error section)
        setError(
          `Fund address not found in transaction logs. Please check the transaction on the block explorer to find your vault address.`
        );
        
        console.error("Failed to extract fundAddress from transaction receipt:", {
          txHash: txHashValue,
          receipt,
          factoryAddress,
          logsCount: receipt.logs.length,
          txUrl,
        });
        
        // Keep modal open longer so user can see the transaction link
        setTimeout(() => {
          onClose();
        }, 8000);
      }
    } catch (err) {
      setError(getErrorMessage(err));
      setStatus(null);
      setIsPending(false);
    }
  };

  // Get selected assets with full data
  const selectedAssetData: Asset[] = [
    ...(networkConfig?.assets.filter((a) => selectedAssets.includes(a.address)) || []),
    ...gmxMarkets
      .filter((market) => selectedGmxMarkets.includes(market.address))
      .map((market) => ({
        symbol: market.symbol,
        address: market.address,
        decimals: 18,
        isDeposit: false,
        category: "Leverage",
      })),
  ];

  if (!isOpen) return null;

  return (
    <>
      {Toast}
      <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/55"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-border shadow-2xl bg-modal-surface mx-4 animate-scale-in">
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-muted hover:text-foreground transition-colors z-10"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {/* Step indicator */}
        <div className="pt-8 pb-6 px-8 border-b border-border">
          <StepIndicator
            steps={steps}
            currentStep={currentStep}
            onStepClick={(step) => step < currentStep && setCurrentStep(step)}
          />
        </div>

        {/* Content */}
        <div className="p-8">
          {currentStep === 1 && (
            <VaultInfoStep
              data={vaultInfo}
              onChange={handleVaultInfoChange}
              strategies={strategiesData}
              selectedStrategyId={selectedStrategyId}
              onStrategyChange={setSelectedStrategyId}
              isLoadingStrategies={isLoadingStrategies}
              hideStrategySelector={Boolean(initialData?.strategyId)}
            />
          )}
          {currentStep === 2 && networkConfig && (
            <>
              <VaultAssetsStep
                availableAssets={networkConfig.assets}
                selectedAssets={selectedAssets}
                onChange={handleAssetsChange}
              />

              {gmxMarkets.length > 0 && (
                <div className="mt-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">GMX Markets (Perps)</h3>
                    <span className="text-xs text-muted">
                      {selectedGmxMarkets.length} selected
                    </span>
                  </div>
                  <p className="text-xs text-muted">
                    Enable GMX V2 perpetual trading. WETH will be auto-added for execution fees.
                  </p>
                  {selectedGmxMarkets.length > 0 && (
                    <div className="p-2 bg-blue-500/10 border border-blue-500/30 rounded text-xs text-blue-400">
                      💡 <strong>WETH added (non-deposit)</strong> – WETH is used for GMX execution fees only (~0.0001 ETH per trade). The manager funds WETH directly after vault creation. Investors deposit USDC as collateral.
                    </div>
                  )}
                  <div className="space-y-2">
                    {gmxMarkets.map((market) => {
                      const selected = selectedGmxMarkets.includes(market.address);
                      const disabled = !selected && totalSelectedAssets >= maxAssets;
                      return (
                        <button
                          key={market.address}
                          type="button"
                          onClick={() => toggleGmxMarket(market.address)}
                          disabled={disabled}
                          className={`
                            w-full flex items-center justify-between p-3 rounded-lg border
                            transition-all duration-200
                            ${selected
                              ? "bg-accent/10 border-accent/40"
                              : "bg-background-secondary hover:bg-muted/10 border-transparent"
                            }
                            ${disabled ? "opacity-60 cursor-not-allowed" : ""}
                          `}
                        >
                          <div className="text-left">
                            <div className="text-sm font-medium">{market.symbol}</div>
                            <div className="text-[11px] text-muted font-mono">
                              {market.address.slice(0, 10)}…{market.address.slice(-4)}
                            </div>
                          </div>
                          <span className={`text-xs ${selected ? "text-accent-strong" : "text-muted"}`}>
                            {selected ? "Selected" : "Select"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="text-[11px] text-muted">
                    Total selected assets: {totalSelectedAssets}/{maxAssets}
                  </div>
                </div>
              )}
            </>
          )}
          {currentStep === 3 && networkConfig && (
            <VaultPreviewStep
              vaultInfo={vaultInfo}
              selectedAssets={selectedAssetData}
              networkName={networkConfig.name}
            />
          )}
          
          {currentStep === 4 && createdVaultAddress && poolManagerLogicAddress && (
            <VaultTradingSetup
              vaultAddress={createdVaultAddress}
              poolManagerLogicAddress={poolManagerLogicAddress}
              factoryAddress={networkConfig.factoryAddress}
              chainId={selectedNetwork}
              onComplete={() => {
                onClose();
                router.push(`/pool/${createdVaultAddress}?network=${selectedNetwork}`);
              }}
              onSkip={() => {
                onClose();
                router.push(`/pool/${createdVaultAddress}?network=${selectedNetwork}`);
              }}
            />
          )}

          {currentStep === 4 && createdVaultAddress && !poolManagerLogicAddress && (
            <div className="space-y-4 text-center">
              <div className="p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
                <p className="text-yellow-400 text-sm">
                  Could not fetch vault manager contract address. You can complete the trading setup from the vault page.
                </p>
              </div>
              <button
                onClick={async () => {
                  // Retry fetching poolManagerLogic
                  try {
                    const poolManagerLogic = await publicClient!.readContract({
                      address: createdVaultAddress as `0x${string}`,
                      abi: poolLogicAbi,
                      functionName: "poolManagerLogic",
                    }) as string;
                    setPoolManagerLogicAddress(poolManagerLogic);
                  } catch {
                    push("Still unable to fetch manager contract. Please try from the vault page.", "error");
                  }
                }}
                className="w-full py-2 px-4 bg-white/10 hover:bg-white/20 rounded-lg text-sm transition-colors"
              >
                Retry
              </button>
              <button
                onClick={() => {
                  onClose();
                  router.push(`/pool/${createdVaultAddress}?network=${selectedNetwork}`);
                }}
                className="w-full py-2 px-4 bg-accent-blue/80 hover:bg-accent-blue rounded-lg text-sm transition-colors"
              >
                Go to Vault Page →
              </button>
            </div>
          )}

          {/* Error message */}
          {error && (
            <div className="mt-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-400">
              <p>{error}</p>
              {txHash && networkConfig && (
                <div className="mt-2">
                  <a
                    href={`${networkConfig.blockExplorer}/tx/${txHash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-red-300 hover:text-red-200 hover:underline inline-flex items-center gap-1"
                  >
                    View transaction on block explorer
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                </div>
              )}
            </div>
          )}

          {/* Status message */}
          {status && (
            <div className="mt-4 p-3 bg-accent/10 border border-accent/30 rounded-lg text-sm text-accent-strong">
              {status}
            </div>
          )}

          {/* Wrong network warning */}
          {isWrongNetwork && currentStep === 3 && (
            <div className="mt-4 p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5 text-yellow-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <div className="flex-1">
                  <p className="text-sm text-yellow-400 font-medium">Wrong Network</p>
                  <p className="text-xs text-yellow-500/80">
                    Please switch to {networkConfig?.name} to create this vault
                  </p>
                </div>
                <button
                  onClick={async () => {
                    try {
                      await switchChainAsync({ chainId: selectedNetwork });
                    } catch (e) {
                      console.error("Failed to switch chain:", e);
                    }
                  }}
                  disabled={isSwitching}
                  className="px-4 py-2 rounded-lg bg-yellow-500/20 hover:bg-yellow-500/30 text-yellow-400 text-sm font-medium transition-colors disabled:opacity-50"
                >
                  {isSwitching ? "Switching..." : `Switch to ${networkConfig?.name}`}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer - hidden on step 4 as VaultTradingSetup has its own controls */}
        {currentStep < 4 && (
          <div className="flex items-center justify-between p-6 border-t border-border">
            <button
              onClick={onClose}
              className="btn-ghost px-6 py-3 rounded-full"
            >
              Cancel
            </button>

            <div className="flex items-center gap-3">
              {currentStep > 1 && (
                <button
                  onClick={handleBack}
                  className="btn-ghost px-6 py-3 rounded-full flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                  Back
                </button>
              )}

              {currentStep < 3 ? (
                <button
                  onClick={handleNext}
                  className="btn-primary px-6 py-3 rounded-full"
                >
                  Next
                </button>
              ) : (
                <button
                  onClick={handleCreate}
                  disabled={isPending || !address || isWrongNetwork}
                  className="btn-primary px-6 py-3 rounded-full disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isPending ? "Creating..." : "Create New Vault"}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
      </div>
    </>
  );
}
