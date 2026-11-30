import useAuth from '../../hooks/useAuth';
import useFetch from '../../hooks/useFetch';
import { getCustomer } from '../../api/customerApi';
import PageHeader from '../../components/common/PageHeader';
import { ROLE_LABELS } from '../../utils/constants';

const Line = ({ label, value }) => (
  <div className="summary-line"><span className="muted">{label}</span><span>{value || '—'}</span></div>
);

// "My Account": the logged-in user's own account information. Used by every role
// (admin, staff, production staff and customer).
export default function Account() {
  const { user } = useAuth();
  const isCustomer = user.role === 'customer';
  // customers also have a customer profile (address, contact no. ...)
  const { data: customer } = useFetch(() => (isCustomer && user.customer_id ? getCustomer(user.customer_id) : Promise.resolve(null)), [user.customer_id]);

  const initials = `${user.firstname?.[0] || ''}${user.lastname?.[0] || ''}`.toUpperCase();

  return (
    <>
      <PageHeader title="My Account" subtitle="Your account information." />

      <div className="card">
        <div className="account-head">
          <div className="account-avatar">{initials}</div>
          <div>
            <strong style={{ fontSize: 18 }}>{user.firstname} {user.lastname}</strong>
            <div><span className="role-chip">{ROLE_LABELS[user.role]}</span></div>
          </div>
        </div>
      </div>

      <div className="grid two">
        <div className="card">
          <h3>Account details</h3>
          <Line label="First name" value={user.firstname} />
          <Line label="Last name" value={user.lastname} />
          <Line label="Username" value={user.username} />
          <Line label="Role" value={ROLE_LABELS[user.role]} />
          {user.role === 'production' && <Line label="Department" value={user.department} />}
          <Line label="Account status" value={user.is_active === false ? 'Disabled' : 'Active'} />
        </div>

        {isCustomer && (
          <div className="card">
            <h3>Customer information</h3>
            {customer ? (
              <>
                <Line label="Name" value={customer.name} />
                <Line label="Type" value={customer.customer_type} />
                <Line label="Address" value={customer.address} />
                <Line label="Contact no." value={customer.contact_no} />
                <Line label="Facebook" value={customer.fb_name} />
                <Line label="Email" value={customer.email} />
              </>
            ) : (
              <div className="muted">Loading…</div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
