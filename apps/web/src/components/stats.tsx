export function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="card p-4 space-y-1">
      <div className="text-sm text-muted">{label}</div>
      <div className="text-3xl md:text-4xl font-display font-light tracking-tight">{value}</div>
      {hint && <div className="text-xs text-muted">{hint}</div>}
    </div>
  );
}
