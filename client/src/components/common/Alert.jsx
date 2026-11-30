// <Alert type="error|warn|success|info">message</Alert>   (renders nothing when children is empty)
export default function Alert({ type = 'info', children }) {
  if (!children) return null;
  return <div className={`alert ${type}`} role={type === 'error' ? 'alert' : 'status'}>{children}</div>;
}
