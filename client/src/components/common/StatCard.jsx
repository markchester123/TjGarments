// <StatCard label="Total Orders" value={7} hint="All active orders" tone="blue|green|red|orange|navy" />
export default function StatCard({ label, value, hint, tone = '' }) {
  return (
    <div className={`stat ${tone}`}>
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}
