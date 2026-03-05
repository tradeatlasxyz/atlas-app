"use client";

const LOCK_TIERS = [
  { duration: "1 week", multiplier: "1x", bonus: "Base", recommended: false },
  { duration: "1 month", multiplier: "1.5x", bonus: "+50%", recommended: false },
  { duration: "6 months", multiplier: "2.5x", bonus: "+150%", recommended: true },
  { duration: "1 year", multiplier: "4x", bonus: "+300%", recommended: false },
  { duration: "4 years", multiplier: "10x", bonus: "+900%", recommended: false },
];

export function LockTiersTable() {
  return (
    <div className="card overflow-hidden">
      <div className="p-6 border-b border-border">
        <h3 className="text-xl font-bold">VE Lock Tiers</h3>
        <p className="text-sm text-muted mt-1">
          Stake longer to earn a higher share of protocol rewards
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-background-secondary">
              <th className="px-6 py-4 text-left text-sm font-medium text-muted">Lock Duration</th>
              <th className="px-6 py-4 text-left text-sm font-medium text-muted">veWeight Multiplier</th>
              <th className="px-6 py-4 text-left text-sm font-medium text-muted">Rewards Boost</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {LOCK_TIERS.map((tier) => (
              <tr
                key={tier.duration}
                className={`hover:bg-accent/5 transition-colors ${
                  tier.recommended ? "bg-accent/5" : ""
                }`}
              >
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{tier.duration}</span>
                    {tier.recommended && (
                      <span className="px-2 py-0.5 rounded-full bg-accent/20 text-accent text-xs font-medium">
                        Popular
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span className="font-bold text-accent">{tier.multiplier}</span>
                </td>
                <td className="px-6 py-4">
                  <span className={tier.bonus === "Base" ? "text-muted" : "text-green-400 font-medium"}>
                    {tier.bonus}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="p-4 bg-background-secondary text-center">
        <p className="text-sm text-muted">
          veWeight = Staked Amount × Multiplier. Higher veWeight = larger share of rewards.
        </p>
      </div>
    </div>
  );
}
