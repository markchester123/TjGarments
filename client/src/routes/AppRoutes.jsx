import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import useAuth from '../hooks/useAuth';
import { HOME_BY_ROLE } from '../utils/constants';

import AdminLayout from '../components/layout/AdminLayout';
import CustomerLayout from '../components/layout/CustomerLayout';

import Login from '../pages/auth/Login';
import Register from '../pages/auth/Register';

import Dashboard from '../pages/admin/Dashboard/Dashboard';
import OrderList from '../pages/admin/Orders/OrderList';
import OrderDetails from '../pages/admin/Orders/OrderDetails';
import NewOrder from '../pages/admin/Orders/NewOrder';
import JobOrder from '../pages/admin/Orders/JobOrder';
import PriceCalculator from '../pages/admin/PriceCalculator/PriceCalculator';
import Production from '../pages/admin/Production/Production';
import ProductionOrder from '../pages/admin/Production/ProductionOrder';
import Designs from '../pages/admin/Designs/Designs';
import Inventory from '../pages/admin/Inventory/Inventory';
import Customers from '../pages/admin/Customers/Customers';
import Payments from '../pages/admin/Payments/Payments';
import Reports from '../pages/admin/Reports/Reports';
import Users from '../pages/admin/Users/Users';
import Account from '../pages/account/Account';

import Catalog from '../pages/customer/Catalog/Catalog';
import PlaceOrder from '../pages/customer/PlaceOrder/PlaceOrder';
import MyOrders from '../pages/customer/MyOrders/MyOrders';
import DesignApproval from '../pages/customer/DesignApproval/DesignApproval';

// "/" sends each user to their own home page
function RootRedirect() {
  const { user } = useAuth();
  return <Navigate to={user ? HOME_BY_ROLE[user.role] : '/login'} replace />;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* ---------- Admin / Staff / Production Staff ---------- */}
      <Route element={<ProtectedRoute roles={['admin', 'staff', 'production']} />}>
        <Route path="/admin" element={<AdminLayout />}>
          {/* everyone in the admin area */}
          <Route path="orders" element={<OrderList />} />
          <Route path="orders/:id" element={<OrderDetails />} />
          <Route path="orders/:id/job-order" element={<JobOrder />} />
          <Route path="account" element={<Account />} />

          {/* admin + production staff */}
          <Route element={<ProtectedRoute roles={['admin', 'production']} />}>
            <Route path="production" element={<Production />} />
            <Route path="production/:id" element={<ProductionOrder />} />
            <Route path="designs" element={<Designs />} />
            <Route path="inventory" element={<Inventory />} />
          </Route>

          {/* admin + staff */}
          <Route element={<ProtectedRoute roles={['admin', 'staff']} />}>
            <Route path="orders/new" element={<NewOrder />} />
            <Route path="customers" element={<Customers />} />
            <Route path="payments" element={<Payments />} />
          </Route>

          {/* staff only (the Price Calculator was removed from the admin side) */}
          <Route element={<ProtectedRoute roles={['staff']} />}>
            <Route path="price-calculator" element={<PriceCalculator />} />
          </Route>

          {/* admin only */}
          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route index element={<Dashboard />} />
            <Route path="reports" element={<Reports />} />
            <Route path="users" element={<Users />} />
          </Route>
        </Route>
      </Route>

      {/* ---------- Customer portal ---------- */}
      <Route element={<ProtectedRoute roles={['customer']} />}>
        <Route path="/portal" element={<CustomerLayout />}>
          <Route index element={<Catalog />} />
          <Route path="place-order" element={<PlaceOrder />} />
          <Route path="my-orders" element={<MyOrders />} />
          <Route path="design-approval" element={<DesignApproval />} />
          <Route path="account" element={<Account />} />
        </Route>
      </Route>

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}
