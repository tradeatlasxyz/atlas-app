"use client";

import { useState, useEffect } from "react";
import { usePublicClient } from "wagmi";
import { encodeFunctionData, parseUnits, formatUnits } from "viem";
import { poolManagerLogicAbi, poolFactoryAbi, erc20Abi, poolLogicAbi } from "@/lib/abi";
import { useWalletConnectionState } from "@/hooks/useWalletConnectionState";

// Backend trader address that will execute automated trades
// Set via NEXT_PUBLIC_BACKEND_TRADER_ADDRESS environment variable
const BACKEND_TRADER_ADDRESS = process.env.NEXT_PUBLIC_BACKEND_TRADER_ADDRESS || "";

// GMX contract addresses per chain
// NOTE: GMX V2.1 ExchangeRouter.sendTokens() calls router.pluginTransfer()
// which does token.transferFrom() with msg.sender = BaseRouter.
// So approvals must target the BASE ROUTER, not the Exchange Router.
const GMX_CONFIG: Record<
  number,
  {
    exchangeRouter: string;
    baseRouter: string;
    weth: string;
    usdc: string;
    /** GMX market long tokens that MUST be in the vault's supported assets.
     *  The dHEDGE GMX V2 Guard checks that the market's long token is a
     *  supported asset; without it createOrder reverts with error 'lt'. */
    longTokens: { asset: string; symbol: string }[];
  }
> = {
  42161: {
    // Arbitrum
    exchangeRouter: "0x1C3fa76e6E1088bCE750f23a5BFcffa1efEF6A41",
    baseRouter: "0x7452c558d45f8afC8c83dAe62C3f8A5BE19c71f6",
    weth: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1",
    usdc: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
    longTokens: [
      // BTC market long token = WBTC
      { asset: "0x2f2a2543B76A4166549F7aaB2e75Bef0aefC5B0f", symbol: "WBTC" },
      // ETH market long token = WETH (already added if WETH is a supported asset)
      // SOL market long token
      { asset: "0x2bcC6D6CdBbDC0a4071e48bb3B969b06B3330c07", symbol: "SOL" },
    ],
  },
};

interface VaultTradingSetupProps {
  vaultAddress: string;
  poolManagerLogicAddress: string;
  /** Factory address for validating assets before adding */
  factoryAddress: string;
  /** Chain ID of the vault (defaults to 42161/Arbitrum) */
  chainId?: number;
  onComplete?: () => void;
  onSkip?: () => void;
}

interface SetupStep {
  id: string;
  title: string;
  description: string;
  status: "pending" | "in_progress" | "completed" | "skipped" | "error";
  action?: () => Promise<void>;
  optional?: boolean;
}

export function VaultTradingSetup({
  vaultAddress,
  poolManagerLogicAddress,
  factoryAddress,
  chainId = 42161,
  onComplete,
  onSkip,
}: VaultTradingSetupProps) {
  const { address, walletClient } = useWalletConnectionState();
  const publicClient = usePublicClient();
  
  const [steps, setSteps] = useState<SetupStep[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [traderAddress, setTraderAddress] = useState<string | null>(null);

  // Resolve chain-specific GMX config
  const gmxConfig = GMX_CONFIG[chainId];
  const isGmxSupported = Boolean(gmxConfig);

  // Check current trader on mount
  useEffect(() => {
    const checkTrader = async () => {
      if (!publicClient || !poolManagerLogicAddress) return;
      
      try {
        const trader = await publicClient.readContract({
          address: poolManagerLogicAddress as `0x${string}`,
          abi: poolManagerLogicAbi,
          functionName: "trader",
        }) as string;
        setTraderAddress(trader);
      } catch (err) {
        console.error("Failed to read trader:", err);
      }
    };
    
    checkTrader();
  }, [publicClient, poolManagerLogicAddress]);

  // Initialize steps based on chain capabilities
  useEffect(() => {
    if (!BACKEND_TRADER_ADDRESS) {
      console.error("NEXT_PUBLIC_BACKEND_TRADER_ADDRESS not configured");
      return;
    }
    const isTraderSet = traderAddress && traderAddress.toLowerCase() === BACKEND_TRADER_ADDRESS.toLowerCase();
    
    const baseSteps: SetupStep[] = [
      {
        id: "setTrader",
        title: "Authorize Trading Bot",
        description: `Allow the Atlas trading bot (${BACKEND_TRADER_ADDRESS ? `${BACKEND_TRADER_ADDRESS.slice(0, 10)}...` : "not configured"}) to execute trades on your vault.`,
        status: isTraderSet ? "completed" : "pending",
      },
    ];

    // GMX-specific steps only for chains that support GMX (Arbitrum)
    if (isGmxSupported) {
      baseSteps.push(
        {
          id: "approveWeth",
          title: "Approve WETH for GMX ⚡",
          description: "REQUIRED: Vault needs WETH approved for GMX execution fees (~0.0001 ETH per trade). Without this, trades will fail.",
          status: "pending",
        },
        {
          id: "approveUsdc",
          title: "Approve USDC for GMX",
          description: "REQUIRED: Vault needs USDC approved as collateral for GMX perpetual trades.",
          status: "pending",
        },
        {
          id: "addLongTokens",
          title: "Add Market Long Tokens",
          description:
            "REQUIRED: The dHEDGE GMX guard requires each market's long token (e.g. WBTC for BTC market) to be in the vault's supported assets. Without this, trades fail with error 'lt'.",
          status: "pending",
        },
        {
          id: "fundWeth",
          title: "Fund WETH for Execution Fees (Manager)",
          description: "Transfer 0.01 WETH from your wallet to the vault for GMX execution fees. This is an operational cost — no shares are minted. Investors deposit USDC separately.",
          status: "pending",
          optional: true,
        },
        {
          id: "fundUsdc",
          title: "Deposit USDC (Trading Collateral)",
          description: "Deposit USDC into the vault as initial trading collateral. You will receive vault shares for this deposit.",
          status: "pending",
          optional: true,
        },
      );
    }

    setSteps(baseSteps);
  }, [traderAddress, isGmxSupported]);

  const updateStepStatus = (stepId: string, status: SetupStep["status"]) => {
    setSteps((prev) =>
      prev.map((s) => (s.id === stepId ? { ...s, status } : s))
    );
  };

  const executeSetTrader = async () => {
    if (!walletClient || !publicClient) throw new Error("Wallet not connected");
    if (!BACKEND_TRADER_ADDRESS) throw new Error("Backend trader address not configured");
    
    const hash = await walletClient.writeContract({
      address: poolManagerLogicAddress as `0x${string}`,
      abi: poolManagerLogicAbi,
      functionName: "setTrader",
      args: [BACKEND_TRADER_ADDRESS as `0x${string}`],
    });
    
    await publicClient.waitForTransactionReceipt({ hash });
    return hash;
  };

  const executeApproveToken = async (tokenAddress: string, tokenName: string) => {
    if (!walletClient || !publicClient) throw new Error("Wallet not connected");
    if (!gmxConfig) throw new Error("GMX not supported on this chain");
    
    const MAX_UINT256 = BigInt("0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff");
    
    // GMX V2.1: ExchangeRouter.sendTokens() calls router.pluginTransfer()
    // which does token.transferFrom() with msg.sender = BaseRouter.
    // We need to approve BOTH the Exchange Router (for direct calls) and
    // the Base Router (for pluginTransfer token movements).
    const spenders = [
      { addr: gmxConfig.exchangeRouter, label: "Exchange Router" },
      { addr: gmxConfig.baseRouter, label: "Base Router" },
    ];
    
    let lastHash: `0x${string}` | undefined;
    for (const spender of spenders) {
      const approveCalldata = encodeFunctionData({
        abi: erc20Abi,
        functionName: "approve",
        args: [spender.addr as `0x${string}`, MAX_UINT256],
      });
      
      const hash = await walletClient.writeContract({
        address: vaultAddress as `0x${string}`,
        abi: poolLogicAbi,
        functionName: "execTransaction",
        args: [tokenAddress as `0x${string}`, approveCalldata],
      });
      
      await publicClient.waitForTransactionReceipt({ hash });
      lastHash = hash;
    }
    
    return lastHash!;
  };

  /**
   * Fund WETH for execution fees — DIRECT TRANSFER, no shares minted.
   * 
   * This transfers WETH directly to the vault contract. Because no shares are
   * minted, the WETH effectively becomes a "donation" to the vault's NAV. When
   * the bot consumes it for GMX execution fees, the cost is borne equally by all
   * shareholders (including the manager). This is the correct model: the manager
   * seeds operational WETH, and the cost is covered by management/performance fees.
   */
  const executeFundWeth = async (tokenAddress: string) => {
    if (!walletClient || !publicClient || !address) throw new Error("Wallet not connected");

    const transferAmount = parseUnits("0.01", 18); // 0.01 WETH for execution fees

    // Check user balance
    const balance = await publicClient.readContract({
      address: tokenAddress as `0x${string}`,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: [address as `0x${string}`],
    }) as bigint;

    if (balance < transferAmount) {
      const balFormatted = formatUnits(balance, 18);
      throw new Error(
        `Insufficient WETH balance (have ${Number(balFormatted).toFixed(4)}). ` +
        `Need at least 0.01 WETH for execution fees. You can fund this later from the vault page.`
      );
    }

    // Direct ERC-20 transfer to vault — no deposit(), no shares minted
    const transferHash = await walletClient.writeContract({
      address: tokenAddress as `0x${string}`,
      abi: erc20Abi,
      functionName: "transfer",
      args: [vaultAddress as `0x${string}`, transferAmount],
    });
    await publicClient.waitForTransactionReceipt({ hash: transferHash });
    return transferHash;
  };

  /**
   * Deposit USDC as trading collateral — uses poolLogic.deposit(), mints shares.
   * 
   * This is a standard investor deposit: the manager deposits USDC as initial
   * collateral and receives vault shares proportional to the deposit value.
   * The USDC is used by the bot as collateral for GMX perpetual positions.
   */
  const executeDepositUsdc = async (tokenAddress: string) => {
    if (!walletClient || !publicClient || !address) throw new Error("Wallet not connected");

    const depositAmount = parseUnits("100", 6); // 100 USDC

    // Check user balance
    const balance = await publicClient.readContract({
      address: tokenAddress as `0x${string}`,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: [address as `0x${string}`],
    }) as bigint;

    if (balance < depositAmount) {
      const balFormatted = formatUnits(balance, 6);
      throw new Error(
        `Insufficient USDC balance (have ${Number(balFormatted).toFixed(2)}). ` +
        `Need at least 100 USDC for trading collateral. You can deposit later from the vault page.`
      );
    }

    // Approve pool to spend USDC
    const allowance = await publicClient.readContract({
      address: tokenAddress as `0x${string}`,
      abi: erc20Abi,
      functionName: "allowance",
      args: [address as `0x${string}`, vaultAddress as `0x${string}`],
    }) as bigint;

    if (allowance < depositAmount) {
      const approveHash = await walletClient.writeContract({
        address: tokenAddress as `0x${string}`,
        abi: erc20Abi,
        functionName: "approve",
        args: [vaultAddress as `0x${string}`, depositAmount],
      });
      await publicClient.waitForTransactionReceipt({ hash: approveHash });
    }

    // Deposit into vault — this mints shares to the manager
    const depositHash = await walletClient.writeContract({
      address: vaultAddress as `0x${string}`,
      abi: poolLogicAbi,
      functionName: "deposit",
      args: [tokenAddress as `0x${string}`, depositAmount],
    });
    await publicClient.waitForTransactionReceipt({ hash: depositHash });
    return depositHash;
  };

  /**
   * Add market long tokens (e.g. WBTC) to the vault's supported assets.
   *
   * The dHEDGE GMX V2 Guard checks that the market's long token is in the
   * vault's supported assets list.  Without it, createOrder reverts with 'lt'.
   *
   * Each token is validated against the factory's governance (isValidAsset)
   * before attempting to add it. Tokens not registered on the factory are
   * skipped with a warning — they need to be registered via governance first.
   */
  const executeAddLongTokens = async () => {
    if (!walletClient || !publicClient) throw new Error("Wallet not connected");
    if (!gmxConfig) throw new Error("GMX not supported on this chain");

    // Read current supported assets
    const assets = (await publicClient.readContract({
      address: poolManagerLogicAddress as `0x${string}`,
      abi: poolManagerLogicAbi,
      functionName: "getSupportedAssets",
    })) as { asset: string; isDeposit: boolean }[];

    const supported = new Set(
      assets.map((a) => a.asset.toLowerCase()),
    );

    // Find missing long tokens
    const missing = gmxConfig.longTokens.filter(
      (lt) => !supported.has(lt.asset.toLowerCase()),
    );

    if (missing.length === 0) {
      // All long tokens already present — nothing to do
      return;
    }

    // Pre-validate each token against the factory's governance.
    // The Atlas factory may have a different asset registry than the dHEDGE factory,
    // so some tokens (e.g. SOL) might not be registered yet.
    const validMissing: typeof missing = [];
    const invalidTokens: string[] = [];

    for (const lt of missing) {
      try {
        const isValid = await publicClient.readContract({
          address: factoryAddress as `0x${string}`,
          abi: poolFactoryAbi,
          functionName: "isValidAsset",
          args: [lt.asset as `0x${string}`],
        });
        if (isValid) {
          validMissing.push(lt);
        } else {
          invalidTokens.push(lt.symbol);
          console.warn(
            `Long token ${lt.symbol} (${lt.asset}) is not registered on factory governance — skipping.`
          );
        }
      } catch {
        // If isValidAsset call fails, still try adding (let changeAssets decide)
        validMissing.push(lt);
      }
    }

    if (validMissing.length === 0) {
      throw new Error(
        `Cannot add long tokens: ${invalidTokens.join(", ")} not registered on the protocol's asset registry. ` +
        `Contact the protocol team to register these assets.`
      );
    }

    const addAssets = validMissing.map((lt) => ({
      asset: lt.asset as `0x${string}`,
      isDeposit: false, // Long tokens are NOT deposit assets
    }));

    const hash = await walletClient.writeContract({
      address: poolManagerLogicAddress as `0x${string}`,
      abi: poolManagerLogicAbi,
      functionName: "changeAssets",
      args: [addAssets, []],
    });
    await publicClient.waitForTransactionReceipt({ hash });

    // Warn about skipped tokens after success
    if (invalidTokens.length > 0) {
      setError(
        `Added ${validMissing.map((t) => t.symbol).join(", ")} successfully. ` +
        `Skipped ${invalidTokens.join(", ")} (not yet registered on protocol). ` +
        `Trading for skipped markets will not work until they are registered.`
      );
    }

    return hash;
  };

  const executeStep = async (stepId: string) => {
    setIsProcessing(true);
    setError(null);
    updateStepStatus(stepId, "in_progress");
    
    try {
      switch (stepId) {
        case "setTrader":
          await executeSetTrader();
          break;
        case "approveWeth":
          if (!gmxConfig) throw new Error("GMX not supported on this chain");
          await executeApproveToken(gmxConfig.weth, "WETH");
          break;
        case "approveUsdc":
          if (!gmxConfig) throw new Error("GMX not supported on this chain");
          await executeApproveToken(gmxConfig.usdc, "USDC");
          break;
        case "addLongTokens":
          await executeAddLongTokens();
          break;
        case "fundWeth":
          if (!gmxConfig) throw new Error("GMX not supported on this chain");
          await executeFundWeth(gmxConfig.weth);
          break;
        case "fundUsdc":
          if (!gmxConfig) throw new Error("GMX not supported on this chain");
          await executeDepositUsdc(gmxConfig.usdc);
          break;
      }
      
      updateStepStatus(stepId, "completed");
      
      // Move to next step
      const nextPendingIndex = steps.findIndex(
        (s, i) => i > currentStep && s.status === "pending"
      );
      if (nextPendingIndex !== -1) {
        setCurrentStep(nextPendingIndex);
      } else {
        // All steps completed
        onComplete?.();
      }
    } catch (err: any) {
      console.error(`Failed to execute ${stepId}:`, err);
      updateStepStatus(stepId, "error");
      setError(err?.shortMessage || err?.message || "Transaction failed");
    } finally {
      setIsProcessing(false);
    }
  };

  const skipStep = (stepId: string) => {
    updateStepStatus(stepId, "skipped");
    const nextPendingIndex = steps.findIndex(
      (s, i) => i > currentStep && s.status === "pending"
    );
    if (nextPendingIndex !== -1) {
      setCurrentStep(nextPendingIndex);
    }
  };

  const allRequiredComplete = steps
    .filter((s) => !s.optional)
    .every((s) => s.status === "completed" || s.status === "skipped");

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-xl font-display font-medium tracking-tight mb-2">Setup Automated Trading</h2>
        <p className="text-muted text-sm">
          Complete these steps to enable the Atlas bot to trade on your vault.
        </p>
      </div>

      {/* Steps List */}
      <div className="space-y-3">
        {steps.map((step, index) => (
          <div
            key={step.id}
            className={`p-4 rounded-lg border transition-all ${
              step.status === "completed"
                ? "bg-green-500/10 border-green-500/30"
                : step.status === "error"
                ? "bg-red-500/10 border-red-500/30"
                : step.status === "in_progress"
                ? "bg-accent/10 border-accent/30"
                : step.status === "skipped"
                ? "bg-muted/20 border-muted/30 opacity-60"
                : "bg-background-secondary border-border"
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                {/* Status Icon */}
                <div className="mt-0.5">
                  {step.status === "completed" ? (
                    <svg className="w-5 h-5 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : step.status === "error" ? (
                    <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  ) : step.status === "in_progress" ? (
                    <div className="w-5 h-5 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <div className="w-5 h-5 rounded-full border-2 border-muted" />
                  )}
                </div>
                
                <div>
                  <div className="font-medium flex items-center gap-2">
                    {step.title}
                    {step.optional && (
                      <span className="text-xs text-muted bg-muted/20 px-2 py-0.5 rounded">Optional</span>
                    )}
                  </div>
                  <p className="text-sm text-muted mt-1">{step.description}</p>
                </div>
              </div>
              
              {/* Action Buttons */}
              {step.status === "pending" && index === currentStep && (
                <div className="flex gap-2">
                  {step.optional && (
                    <button
                      onClick={() => skipStep(step.id)}
                      className="px-3 py-1.5 text-sm text-muted hover:text-foreground transition-colors"
                    >
                      Skip
                    </button>
                  )}
                  <button
                    onClick={() => executeStep(step.id)}
                    disabled={isProcessing}
                    className="btn-primary px-4 py-1.5 text-sm rounded-lg disabled:opacity-50"
                  >
                    {isProcessing ? "Processing..." : "Execute"}
                  </button>
                </div>
              )}
              
              {step.status === "error" && (
                <button
                  onClick={() => executeStep(step.id)}
                  disabled={isProcessing}
                  className="px-3 py-1.5 text-sm text-red-400 hover:text-red-300 transition-colors"
                >
                  Retry
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Error Display */}
      {error && (
        <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-400">
          {error}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between pt-4 border-t border-border">
        <button
          onClick={onSkip}
          className="text-muted hover:text-foreground text-sm"
        >
          Skip Setup (Do Later)
        </button>
        
        {allRequiredComplete && (
          <button
            onClick={onComplete}
            className="btn-primary px-6 py-2 rounded-lg"
          >
            Complete Setup
          </button>
        )}
      </div>

      {/* Info Box */}
      <div className="p-4 bg-accent/5 border border-accent/20 rounded-lg">
        <h4 className="font-medium text-sm mb-2">How vault funding works</h4>
        <ul className="text-sm text-muted space-y-1">
          <li>• <strong>WETH</strong> — Operational funds for GMX execution fees. Transferred directly to the vault (no shares minted). The manager bears this cost.</li>
          <li>• <strong>USDC</strong> — Trading collateral deposited via poolLogic.deposit(). Shares are minted proportionally. Investors also deposit USDC.</li>
          <li>• <strong>Long Tokens</strong> — Each GMX market requires its long token (e.g. WBTC for BTC) to be in the vault&apos;s supported assets. Without this, trades fail.</li>
          <li>• The Atlas bot uses USDC as collateral for positions, and WETH to pay GMX keepers.</li>
          <li>• You can revoke bot access anytime via setTrader(0x0).</li>
        </ul>
      </div>
    </div>
  );
}
