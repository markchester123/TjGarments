import Alert from './Alert';

// Shows "Loading..." or the error. Use it at the top of a page:
//   if (loading || error) return <Loader loading={loading} error={error} />;
export default function Loader({ loading, error }) {
  if (error) return <Alert type="error">{error}</Alert>;
  if (loading) return <div className="spinner">Loading…</div>;
  return null;
}
