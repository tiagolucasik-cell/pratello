import { Navigate, Route, Routes } from 'react-router-dom';
import HelpChat from './components/HelpChat';
import ProtectedRoute from './components/ProtectedRoute';
import WelcomeSplash from './components/WelcomeSplash';
import { useApp } from './context/AppContext';
import Admin from './pages/Admin';
import Dashboard from './pages/admin/Dashboard';
import MenuManager from './pages/admin/MenuManager';
import Reports from './pages/admin/Reports';
import Settings from './pages/admin/Settings';
import Coupons from './pages/admin/Coupons';
import Customers from './pages/admin/Customers';
import OrdersAdmin from './pages/admin/OrdersAdmin';
import StoreSettings from './pages/admin/StoreSettings';
import StaffManager from './pages/admin/StaffManager';
import Checkout from './pages/Checkout';
import Deliveries from './pages/Deliveries';
import ReadyBoard from './pages/ReadyBoard';
import Legal from './pages/Legal';
import Login from './pages/Login';
import Menu from './pages/Menu';
import Orders from './pages/Orders';
import MyOrders from './pages/MyOrders';
import OrderTracking from './pages/OrderTracking';
import WhatsAppSent from './pages/WhatsAppSent';
import { homeFor } from './utils/routes';

export default function App() {
  const { session } = useApp();

  return (
    <>
      <WelcomeSplash />
      <HelpChat />
      <Routes>
        <Route path="/" element={session ? <Navigate to={homeFor(session)} replace /> : <Login />} />
        <Route
          path="/cardapio"
          element={
            <ProtectedRoute allow={['cliente']}>
              <Menu />
            </ProtectedRoute>
          }
        />
        <Route
          path="/checkout"
          element={
            <ProtectedRoute allow={['cliente']}>
              <Checkout />
            </ProtectedRoute>
          }
        />
        <Route
          path="/meus-pedidos"
          element={
            <ProtectedRoute allow={['cliente']}>
              <MyOrders />
            </ProtectedRoute>
          }
        />
        <Route
          path="/pedido/:id"
          element={
            <ProtectedRoute allow={['cliente']}>
              <OrderTracking />
            </ProtectedRoute>
          }
        />
        <Route
          path="/pedido-whatsapp/:id"
          element={
            <ProtectedRoute allow={['cliente']}>
              <WhatsAppSent />
            </ProtectedRoute>
          }
        />
        <Route
          path="/pedidos"
          element={
            <ProtectedRoute allow={['funcionario', 'admin']}>
              <Orders />
            </ProtectedRoute>
          }
        />
        <Route
          path="/painel"
          element={
            <ProtectedRoute allow={['funcionario', 'admin']}>
              <ReadyBoard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/entregas"
          element={
            <ProtectedRoute allow={['funcionario', 'admin']}>
              <Deliveries />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute allow={['admin']}>
              <Admin />
            </ProtectedRoute>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="relatorios" element={<Reports />} />
          <Route path="pedidos" element={<OrdersAdmin />} />
          <Route path="clientes" element={<Customers />} />
          <Route path="cupons" element={<Coupons />} />
          <Route path="loja" element={<StoreSettings />} />
          <Route path="cardapio" element={<MenuManager />} />
          <Route path="funcionarios" element={<StaffManager />} />
          <Route path="configuracoes" element={<Settings />} />
        </Route>
        <Route path="/privacidade" element={<Legal />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
