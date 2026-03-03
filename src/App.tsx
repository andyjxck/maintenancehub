import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ProtectedRoute } from './components/routing/ProtectedRoute';
import { AppLayout } from './components/layout/AppLayout';
import { useAuth } from './contexts/AuthContext';

import Marketing from './pages/Marketing';
import Login from './pages/Login';

import ClientDashboard from './pages/client/ClientDashboard';
import ClientTickets from './pages/client/ClientTickets';
import TicketDetail from './pages/client/TicketDetail';
import NewTicket from './pages/client/NewTicket';
import ClientInvoices from './pages/client/ClientInvoices';
import InvoiceCheckout from './pages/client/InvoiceCheckout';
import ClientQuotes from './pages/client/ClientQuotes';

import AdminOverview from './pages/admin/AdminOverview';
import AdminClients from './pages/admin/AdminClients';
import AdminClientDetail from './pages/admin/AdminClientDetail';
import AdminTickets from './pages/admin/AdminTickets';
import AdminTicketDetail from './pages/admin/AdminTicketDetail';
import AdminCrashLogs from './pages/admin/AdminCrashLogs';
import AdminQuotes from './pages/admin/AdminQuotes';
import AdminTimeLogs from './pages/admin/AdminTimeLogs';
import AdminInvoices from './pages/admin/AdminInvoices';

function RootRedirect() {
  const { user, profile, loading } = useAuth();
  if (loading) return (
    <div className="min-h-screen bg-surface-950 flex items-center justify-center">
      <div className="w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
  if (!user || !profile) return <Marketing />;
  return <Navigate to={profile.role === 'admin' ? '/admin' : '/portal'} replace />;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<Login />} />

      {/* Client portal */}
      <Route
        path="/portal"
        element={
          <ProtectedRoute requiredRole="client">
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<ClientDashboard />} />
        <Route path="tickets" element={<ClientTickets />} />
        <Route path="tickets/new" element={<NewTicket />} />
        <Route path="tickets/:id" element={<TicketDetail />} />
        <Route path="invoices" element={<ClientInvoices />} />
        <Route path="invoices/:id/checkout" element={<InvoiceCheckout />} />
        <Route path="quotes" element={<ClientQuotes />} />
      </Route>

      {/* Admin portal */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute requiredRole="admin">
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminOverview />} />
        <Route path="clients" element={<AdminClients />} />
        <Route path="clients/:id" element={<AdminClientDetail />} />
        <Route path="tickets" element={<AdminTickets />} />
        <Route path="tickets/:id" element={<AdminTicketDetail />} />
        <Route path="crashes" element={<AdminCrashLogs />} />
        <Route path="quotes" element={<AdminQuotes />} />
        <Route path="time" element={<AdminTimeLogs />} />
        <Route path="invoices" element={<AdminInvoices />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
