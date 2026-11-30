// Colored pill for any status text: Pending, Sewing, Paid, Partial, Approved, Has balance...
// The color comes from the CSS class "b-<status-in-lowercase-with-dashes>" in index.css
export default function StatusBadge({ status }) {
  if (!status) return null;
  const slug = String(status).toLowerCase().replace(/\s+/g, '-');
  return <span className={`badge b-${slug}`}>{status}</span>;
}
