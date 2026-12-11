import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useFetch from '../../../hooks/useFetch';
import useAuth from '../../../hooks/useAuth';
import { getProducts } from '../../../api/productApi';
import { getCustomers } from '../../../api/customerApi';
import { createOrder } from '../../../api/orderApi';
import PageHeader from '../../../components/common/PageHeader';
import SearchBar from '../../../components/common/SearchBar';
import Alert from '../../../components/common/Alert';
import Loader from '../../../components/common/Loader';
import StatusBadge from '../../../components/common/StatusBadge';
import { formatPeso } from '../../../utils/formatPeso';
import { getUnitPrice, getRegularTier, getBulkTier, getNextTier, computeSubtotal } from '../../../utils/pricing';
import { daysFromNow, leadTimeWarning } from '../../../utils/dateHelpers';
import { LEAD_TIME_DAYS, SIZE_LABELS } from '../../../utils/constants';

const QUICK_QTY = [1, 10, 20, 50, 100];

// Feature 1: the staff picks a product and the number of pieces; the system applies the
// regular or bulk price and shows the total and balance.
export default function PriceCalculator() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: products, loading: l1, error: e1 } = useFetch(() => getProducts(), []);
  const { data: customers, loading: l2, error: e2 } = useFetch(() => getCustomers(), []);

  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [qty, setQty] = useState(1);
  const [sizeCounts, setSizeCounts] = useState(() => Object.fromEntries(SIZE_LABELS.map((size) => [size, ''])));
  const [lines, setLines] = useState([]); // [{ product_id, quantity, sizes }]
  const [customerId, setCustomerId] = useState('');
  const [dueDate, setDueDate] = useState(daysFromNow(LEAD_TIME_DAYS));
  const [paid, setPaid] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const shown = useMemo(
    () => (products || []).filter((p) => p.product_name.toLowerCase().includes(search.trim().toLowerCase())),
    [products, search]
  );

  if (l1 || l2 || e1 || e2) return <Loader loading={l1 || l2} error={e1 || e2} />;

  const selected = products.find((p) => p.product_id === selectedId);
  const regular = selected && getRegularTier(selected);
  const bulk = selected && getBulkTier(selected);
  const unit = selected ? getUnitPrice(selected, qty) : 0;
  const next = selected ? getNextTier(selected, qty) : null;
  const bulkApplied = bulk && Number(qty) >= bulk.min_qty;

  const summary = lines.map((l) => {
    const p = products.find((x) => x.product_id === l.product_id);
    return { ...l, name: p.product_name, unit: getUnitPrice(p, l.quantity), subtotal: computeSubtotal(p, l.quantity) };
  });
  const total = summary.reduce((s, l) => s + l.subtotal, 0);
  const paidNum = Number(paid) || 0;
  const balance = Math.max(total - paidNum, 0);
  const status = total === 0 ? 'Unpaid' : balance === 0 ? 'Paid' : paidNum > 0 ? 'Partial' : 'Unpaid';
  const warning = leadTimeWarning(dueDate);

  const setPaidAmount = (e) => {
    setPaid(e.target.value);
    setError('');
  };

  const sizeSum = SIZE_LABELS.reduce((sum, size) => sum + (Number(sizeCounts[size]) || 0), 0);

  const setSizeCount = (size, value) => {
    setSizeCounts((counts) => ({ ...counts, [size]: value }));
  };

  const selectProduct = (productId) => {
    setSelectedId(productId);
    setSizeCounts(Object.fromEntries(SIZE_LABELS.map((size) => [size, ''])));
  };

  const addLine = () => {
    setError('');
    if (!selected || !(Number(qty) > 0)) return;
    if (sizeSum > 0 && sizeSum !== Number(qty)) {
      setError('Sizes must add up to the number of pieces, or leave them blank.');
      return;
    }
    const sizes = SIZE_LABELS
      .filter((size) => Number(sizeCounts[size]) > 0)
      .map((size) => ({ size_label: size, quantity: Number(sizeCounts[size]) }));
    // same product again: add to the existing line so bulk pricing uses the combined quantity
    setLines((ls) => {
      const found = ls.find((l) => l.product_id === selected.product_id);
      if (found) {
        return ls.map((l) => {
          if (l !== found) return l;
          const combinedSizes = [...(l.sizes || [])];
          sizes.forEach((size) => {
            const existing = combinedSizes.find((entry) => entry.size_label === size.size_label);
            if (existing) existing.quantity += size.quantity;
            else combinedSizes.push({ ...size });
          });
          return { ...l, quantity: l.quantity + Number(qty), sizes: combinedSizes };
        });
      }
      return [...ls, { product_id: selected.product_id, quantity: Number(qty), sizes }];
    });
    setSizeCounts(Object.fromEntries(SIZE_LABELS.map((size) => [size, ''])));
  };

  const save = async () => {
    setError('');
    if (lines.length === 0) return setError('Add at least one product to the order.');
    if (!customerId) return setError('Choose the customer for this order.');
    if (!Number.isFinite(paidNum) || paidNum < 0) return setError('The amount paid cannot be negative.');
    setBusy(true);
    try {
      const res = await createOrder({
        customer_id: Number(customerId),
        created_by: user.user_id,
        order_channel: 'Walk-in',
        payment_terms: 'Cash',
        due_date: dueDate,
        down_payment: paidNum,
        payment_method: 'Cash',
        items: lines.map((l) => ({ product_id: l.product_id, quantity: l.quantity, sizes: l.sizes })),
      });
      navigate(`/admin/orders/${res.order_id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Price Calculator" subtitle="Pick a product and the number of pieces. The system applies the right price." />
      <div className="calc">
        <div>
          <SearchBar value={search} onChange={setSearch} placeholder="Search product, e.g. polo shirt…" />

          <div className="card">
            <h3>1. Choose a product</h3>
            <div className="product-row head"><span>Product</span><span>Price</span><span>Bulk price</span><span>Bulk from</span></div>
            {shown.map((p) => {
              const r = getRegularTier(p);
              const b = getBulkTier(p);
              return (
                <div key={p.product_id} className={`product-row ${selectedId === p.product_id ? 'on' : ''}`} onClick={() => selectProduct(p.product_id)}>
                  <strong>{p.product_name}</strong>
                  <span>{formatPeso(r?.unit_price)}</span>
                  <span>{b ? formatPeso(b.unit_price) : '—'}</span>
                  <span className="muted">{b ? `${b.min_qty} pcs` : '—'}</span>
                </div>
              );
            })}
            {shown.length === 0 && <div className="empty">No product matches your search.</div>}
          </div>

          {selected && (
            <div className="card">
              <h3>2. Number of pieces <span className="muted" style={{ fontWeight: 400 }}>· {selected.product_name}</span></h3>
              <div className="qty-quick">
                <button className="btn ghost" onClick={() => setQty((q) => Math.max(1, Number(q) - 1))} aria-label="Decrease">−</button>
                <input className="input" type="number" min="1" style={{ width: 90, textAlign: 'center' }} value={qty} onChange={(e) => setQty(e.target.value)} />
                <button className="btn ghost" onClick={() => setQty((q) => Number(q) + 1)} aria-label="Increase">+</button>
                {QUICK_QTY.map((n) => (
                  <button key={n} className={`pill ${Number(qty) === n ? 'on' : ''}`} onClick={() => setQty(n)}>{n} {n === 1 ? 'pc' : 'pcs'}</button>
                ))}
              </div>

              <div className="row-between mt" style={{ alignItems: 'stretch' }}>
                <div className={`price-box ${!bulkApplied ? 'applied' : ''}`}>
                  <div className="muted">Regular price {!bulkApplied && <span className="badge b-in-progress">Applied</span>}</div>
                  <div className="big">{formatPeso(regular?.unit_price)}<small className="muted" style={{ fontSize: 12 }}> each</small></div>
                  {bulk && <div className="muted" style={{ fontSize: 12 }}>1 to {bulk.min_qty - 1} pcs</div>}
                </div>
                {bulk && (
                  <div className={`price-box ${bulkApplied ? 'applied' : ''}`}>
                    <div className="muted">Bulk special price {bulkApplied && <span className="badge b-in-progress">Applied</span>}</div>
                    <div className="big">{formatPeso(bulk.unit_price)}<small className="muted" style={{ fontSize: 12 }}> each</small></div>
                    <div className="muted" style={{ fontSize: 12 }}>{bulk.min_qty} pcs or more</div>
                  </div>
                )}
              </div>

              {next && <div className="alert info mt">Add {next.min_qty - Number(qty)} more piece(s) to get the bulk price of {formatPeso(next.unit_price)} each.</div>}

              <div className="row-between mt">
                <div>
                  <div className="muted" style={{ fontSize: 11 }}>PRICE APPLIED</div>
                  <strong style={{ fontSize: 18 }}>{formatPeso(unit)}</strong>
                  <span className="muted"> × {qty || 0} = </span>
                  <strong style={{ fontSize: 18, color: 'var(--navy-text)' }}>{formatPeso(unit * (Number(qty) || 0))}</strong>
                </div>
                <button className="btn" onClick={addLine}>Add to order</button>
              </div>

              <div className="field mt">
                <label>Size <span className="muted">(optional)</span></label>
                <div className="tag-list">
                  {SIZE_LABELS.map((size) => (
                    <div key={size} style={{ width: 70 }}>
                      <div className="muted" style={{ fontSize: 11, textAlign: 'center' }}>{size}</div>
                      <input
                        className="input"
                        type="number"
                        min="0"
                        value={sizeCounts[size]}
                        onChange={(e) => setSizeCount(size, e.target.value)}
                      />
                    </div>
                  ))}
                </div>
                {sizeSum > 0 && sizeSum !== Number(qty) && (
                  <div className="red-text" style={{ fontSize: 12, marginTop: 4 }}>
                    Sizes add up to {sizeSum} but the number of pieces is {qty || 0}.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="card" style={{ position: 'sticky', top: 12 }}>
          <div className="row-between"><h3 style={{ margin: 0 }}>Order summary</h3>
            {lines.length > 0 && <button className="btn small ghost" onClick={() => setLines([])}>Clear</button>}
          </div>

          {summary.length === 0 ? (
            <div className="empty">No items yet. Choose a product and add it to the order.</div>
          ) : (
            summary.map((l) => (
              <div key={l.product_id} className="summary-line">
                <div>
                  <strong>{l.name}</strong>
                  <div className="muted" style={{ fontSize: 12 }}>{l.quantity} × {formatPeso(l.unit)}</div>
                  {l.sizes?.length > 0 && (
                    <div className="muted" style={{ fontSize: 12 }}>
                      {l.sizes.map((size) => `${size.size_label}: ${size.quantity}`).join(', ')}
                    </div>
                  )}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <strong>{formatPeso(l.subtotal)}</strong>{' '}
                  <button className="btn small ghost" onClick={() => setLines((ls) => ls.filter((x) => x.product_id !== l.product_id))} aria-label={`Remove ${l.name}`}>×</button>
                </div>
              </div>
            ))
          )}

          <div className="total-line"><span>Total</span><span className="amt">{formatPeso(total)}</span></div>

          <div className="field">
            <label>Customer</label>
            <select className="input" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">Choose a customer…</option>
              {customers.map((c) => <option key={c.customer_id} value={c.customer_id}>{c.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Due date</label>
            <input className="input" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <Alert type="warn">{warning}</Alert>
          <div className="field">
            <label>Amount paid / down payment (₱)</label>
            <input className="input" type="number" min="0" value={paid} onChange={setPaidAmount} />
          </div>
          <div className="summary-line"><span>Payment</span><StatusBadge status={status} /></div>
          <div className="summary-line"><span className="bold">Balance</span><span className={`bold ${balance > 0 ? 'red-text' : 'green-text'}`} style={{ fontSize: 20 }}>{formatPeso(balance)}</span></div>

          <Alert type="error">{error}</Alert>
          <button className="btn orange mt" style={{ width: '100%' }} onClick={save} disabled={busy || lines.length === 0}>{busy ? 'Saving…' : 'Save order'}</button>
        </div>
      </div>
    </>
  );
}
