import { networkList } from "@/config/networks";

type Props = {
  value: string;
  onChange: (val: string) => void;
  disabledIds?: number[];
};

export function NetworkSelector({ value, onChange, disabledIds = [] }: Props) {
  return (
    <select
      className="touch-target bg-surface min-h-[44px] rounded-lg px-4 py-2 text-sm"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label="Select network"
    >
      {networkList.map((network) => (
        <option key={network.chainId} value={network.chainId.toString()} disabled={disabledIds.includes(network.chainId) || network.comingSoon}>
          {network.name}
        </option>
      ))}
    </select>
  );
}
