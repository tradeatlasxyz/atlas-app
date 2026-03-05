"use client";


import { InfoTooltip } from "./Tooltip";

export interface VaultInfoData {
  vaultName: string;
  vaultSymbol: string;
  managerName: string;
  managerAddress: string;
  isPrivate: boolean;
  performanceFee: number;
  managementFee: number;
  entryFee: number;
  exitFee: number;
}

export interface StrategyOption {
  id: string;
  name: string;
  asset: string;
  timeframe: string;
}

interface VaultInfoStepProps {
  data: VaultInfoData;
  onChange: (data: Partial<VaultInfoData>) => void;
  strategies?: StrategyOption[];
  selectedStrategyId?: string;
  onStrategyChange?: (strategyId: string) => void;
  isLoadingStrategies?: boolean;
  /** If true, strategy selector is hidden (e.g., when coming from Lab with pre-set strategy) */
  hideStrategySelector?: boolean;
}

export function VaultInfoStep({
  data,
  onChange,
  strategies,
  selectedStrategyId,
  onStrategyChange,
  isLoadingStrategies,
  hideStrategySelector,
}: VaultInfoStepProps) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-display font-medium tracking-tight">Create New Vault</h2>
        <p className="text-sm text-muted mt-1">V2 vault</p>
      </div>

      {/* Strategy Selector - only shown when not coming from Lab */}
      {!hideStrategySelector && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium">Link to Strategy</label>
            <InfoTooltip content="Link this vault to a trading strategy to enable investor reports and automated trading signals." />
          </div>
          <select
            value={selectedStrategyId || ""}
            onChange={(e) => onStrategyChange?.(e.target.value)}
            disabled={isLoadingStrategies}
            className="w-full h-12 px-4 border border-border rounded-xl bg-background-secondary focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent text-foreground"
          >
            <option value="">No strategy (optional)</option>
            {isLoadingStrategies ? (
              <option disabled>Loading strategies...</option>
            ) : (
              strategies?.map((strategy) => (
                <option key={strategy.id} value={strategy.id}>
                  {strategy.name} ({strategy.asset}/{strategy.timeframe})
                </option>
              ))
            )}
          </select>
          {selectedStrategyId && (
            <p className="text-sm font-medium text-accent-strong">
              Vault will show investor report data from the linked strategy.
            </p>
          )}
        </div>
      )}

      {/* Vault Name & Symbol - Two columns */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-sm font-medium">Vault Name</label>
          <input
            type="text"
            value={data.vaultName}
            onChange={(e) => onChange({ vaultName: e.target.value })}
            placeholder="Awesome Fund"
            className="w-full h-12 px-4 border border-border rounded-xl bg-background-secondary focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent placeholder:text-muted"
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Vault Symbol</label>
          <input
            type="text"
            value={data.vaultSymbol}
            onChange={(e) => onChange({ vaultSymbol: e.target.value.toUpperCase() })}
            placeholder="DHVT"
            maxLength={10}
            className="w-full h-12 px-4 border border-border rounded-xl bg-background-secondary focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent placeholder:text-muted uppercase"
          />
        </div>
      </div>

      {/* Manager Name & Vault Privacy */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium">Manager Name</label>
            <InfoTooltip content="Your display name visible to depositors" />
          </div>
          <input
            type="text"
            value={data.managerName}
            onChange={(e) => onChange({ managerName: e.target.value })}
            placeholder="Day Ralio"
            className="w-full h-12 px-4 border border-border rounded-xl bg-background-secondary focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent placeholder:text-muted"
          />
        </div>
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium">Vault Privacy</label>
            <InfoTooltip content="Private vaults require whitelist for deposits" />
          </div>
          <div className="flex h-12 rounded-xl border border-border overflow-hidden">
            <button
              type="button"
              onClick={() => onChange({ isPrivate: true })}
              className={`
                flex-1 text-sm font-medium transition-colors
                ${data.isPrivate
                  ? "bg-accent text-accent-foreground"
                  : "bg-background-secondary text-muted hover:bg-muted/20"
                }
              `}
            >
              Private
            </button>
            <button
              type="button"
              onClick={() => onChange({ isPrivate: false })}
              className={`
                flex-1 text-sm font-medium transition-colors
                ${!data.isPrivate
                  ? "bg-accent text-accent-foreground"
                  : "bg-background-secondary text-muted hover:bg-muted/20"
                }
              `}
            >
              Public
            </button>
          </div>
        </div>
      </div>

      {/* Manager Address */}
      <div className="space-y-2">
        <label className="text-sm font-medium">Manager Address</label>
        <input
          type="text"
          value={data.managerAddress}
          disabled
          className="w-full h-12 px-4 border border-border rounded-xl bg-muted/10 text-muted cursor-not-allowed font-mono text-sm"
        />
      </div>

      {/* Performance Fee */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium">Performance Fee</label>
          <InfoTooltip content="Fee charged on profits (max 50%)" />
        </div>
        <div className="relative max-w-xs">
          <input
            type="number"
            value={data.performanceFee}
            onChange={(e) => onChange({ performanceFee: Math.min(50, Math.max(0, Number(e.target.value))) })}
            min={0}
            max={50}
            step={1}
            className="w-full h-12 px-4 pr-10 border border-border rounded-xl bg-background-secondary focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent"
          />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted">%</span>
        </div>
      </div>

      {/* Management Fee */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium">Management Fee</label>
          <InfoTooltip content="Annual fee on AUM (max 3%)" />
        </div>
        <div className="relative max-w-xs">
          <input
            type="number"
            value={data.managementFee}
            onChange={(e) => onChange({ managementFee: Math.min(3, Math.max(0, Number(e.target.value))) })}
            min={0}
            max={3}
            step={0.1}
            className="w-full h-12 px-4 pr-10 border border-border rounded-xl bg-background-secondary focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent"
          />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted">%</span>
        </div>
      </div>
    </div>
  );
}
