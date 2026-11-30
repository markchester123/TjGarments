import { SIZE_LABELS } from '../../utils/constants';
import { formatPeso } from '../../utils/formatPeso';
import { getUnitPrice, computeSubtotal, getNextTier } from '../../utils/pricing';
import { newItem, sizesTotal, itemsTotal } from '../../utils/orderItems';

// The product rows of an order form. Used by the staff "New Order" page and the customer "Place Order" page.
// Feature 1: the unit price (regular or bulk) and subtotal are computed automatically.
//
// props: products (from getProducts), items (array of rows), onChange(newItems)
export default function ItemsEditor({ products, items, onChange }) {
  const update = (key, patch) => onChange(items.map((it) => (it.key === key ? { ...it, ...patch } : it)));
  const setSize = (key, label, value) =>
    onChange(items.map((it) => (it.key === key ? { ...it, sizes: { ...it.sizes, [label]: value } } : it)));
  const remove = (key) => onChange(items.filter((it) => it.key !== key));

  return (
    <div>
      {items.map((it, idx) => {
        const product = products.find((p) => p.product_id === Number(it.product_id));
        const qty = Number(it.quantity) || 0;
        const unit = product && qty > 0 ? getUnitPrice(product, qty) : 0;
        const next = product && qty > 0 ? getNextTier(product, qty) : null;
        const sizeSum = sizesTotal(it);

        return (
          <div className="card" key={it.key} style={{ background: '#f8fafc', boxShadow: 'none', border: '1px solid var(--border)' }}>
            <div className="row-between" style={{ marginBottom: 8 }}>
              <strong>Item {idx + 1}</strong>
              {items.length > 1 && (
                <button type="button" className="btn small ghost" onClick={() => remove(it.key)}>Remove</button>
              )}
            </div>
            <div className="form-grid">
              <div className="field">
                <label>Product</label>
                <select className="input" value={it.product_id} onChange={(e) => update(it.key, { product_id: e.target.value })}>
                  <option value="">Choose a product…</option>
                  {products.map((p) => (
                    <option key={p.product_id} value={p.product_id}>{p.product_name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Number of pieces</label>
                <input className="input" type="number" min="1" value={it.quantity} onChange={(e) => update(it.key, { quantity: e.target.value })} />
              </div>
              <div className="field">
                <label>Price per piece</label>
                <div className="input" style={{ background: '#f1f5f9' }}>{unit ? formatPeso(unit) : '—'}</div>
              </div>
              <div className="field">
                <label>Subtotal</label>
                <div className="input bold" style={{ background: '#f1f5f9' }}>{product && qty > 0 ? formatPeso(computeSubtotal(product, qty)) : '—'}</div>
              </div>
            </div>

            {next && (
              <div className="alert info" style={{ marginBottom: 8 }}>
                Add {next.min_qty - qty} more piece(s) to get the bulk price of {formatPeso(next.unit_price)} each.
              </div>
            )}

            <div className="field" style={{ marginBottom: 0 }}>
              <label>Sizes (optional)</label>
              <div className="tag-list">
                {SIZE_LABELS.map((s) => (
                  <div key={s} style={{ width: 70 }}>
                    <div className="muted" style={{ fontSize: 11, textAlign: 'center' }}>{s}</div>
                    <input className="input" type="number" min="0" value={it.sizes[s]} onChange={(e) => setSize(it.key, s, e.target.value)} />
                  </div>
                ))}
              </div>
              {sizeSum > 0 && qty > 0 && sizeSum !== qty && (
                <div className="red-text" style={{ fontSize: 12, marginTop: 4 }}>
                  Sizes add up to {sizeSum} but the number of pieces is {qty}.
                </div>
              )}
            </div>
          </div>
        );
      })}

      <div className="row-between">
        <button type="button" className="btn ghost" onClick={() => onChange([...items, newItem()])}>+ Add another product</button>
        <div className="bold">Order total: <span style={{ fontSize: 20, color: 'var(--navy-text)' }}>{formatPeso(itemsTotal(items, products))}</span></div>
      </div>
    </div>
  );
}
