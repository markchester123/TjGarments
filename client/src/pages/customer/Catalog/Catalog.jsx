import { useNavigate } from 'react-router-dom';
import useFetch from '../../../hooks/useFetch';
import { getProducts } from '../../../api/productApi';
import PageHeader from '../../../components/common/PageHeader';
import Loader from '../../../components/common/Loader';
import { formatPeso } from '../../../utils/formatPeso';

export default function Catalog() {
  const navigate = useNavigate();
  const { data: products, loading, error } = useFetch(() => getProducts(), []);
  if (loading || error) return <Loader loading={loading} error={error} />;

  return (
    <>
      <PageHeader title="Product Catalog" subtitle="Choose a product to start your order. Bigger orders get a better price per piece." />
      <div className="catalog">
        {products.map((p) => (
          <div className="product" key={p.product_id}>
            <span className="cat">{p.category}</span>
            <span className="name">{p.product_name}</span>
            <div>
              {[...p.tiers].sort((a, b) => a.min_qty - b.min_qty).map((t, i, arr) => (
                <div className="tier" key={t.min_qty}>
                  <span className="muted">
                    {t.min_qty}{arr[i + 1] ? `–${arr[i + 1].min_qty - 1}` : '+'} pcs
                  </span>
                  <strong>{formatPeso(t.unit_price)} each</strong>
                </div>
              ))}
            </div>
            <button className="btn orange" onClick={() => navigate('/portal/place-order', { state: { product_id: p.product_id } })}>
              Order this
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
