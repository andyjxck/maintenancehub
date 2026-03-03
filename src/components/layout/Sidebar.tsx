import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Ticket,
  FileText,
  Plus,
  Users,
  AlertTriangle,
  Clock,
  Receipt,
  MessageSquare,
  LogOut,
  ChevronLeft,
} from 'lucide-react';
import maintainaLogo from '../../assets/images/maintainalogo.png';
import { useAuth } from '../../contexts/AuthContext';

interface NavItem {
  icon: React.ReactNode;
  label: string;
  to: string;
}

const ADMIN_NAV: NavItem[] = [
  { icon: <LayoutDashboard size={18} />, label: 'Overview', to: '/admin' },
  { icon: <Users size={18} />, label: 'Clients', to: '/admin/clients' },
  { icon: <Ticket size={18} />, label: 'Tickets', to: '/admin/tickets' },
  { icon: <AlertTriangle size={18} />, label: 'Crash Logs', to: '/admin/crashes' },
  { icon: <MessageSquare size={18} />, label: 'Quotes', to: '/admin/quotes' },
  { icon: <Clock size={18} />, label: 'Time Logs', to: '/admin/time' },
  { icon: <Receipt size={18} />, label: 'Invoices', to: '/admin/invoices' },
];

const CLIENT_NAV: NavItem[] = [
  { icon: <LayoutDashboard size={18} />, label: 'Dashboard', to: '/portal' },
  { icon: <Ticket size={18} />, label: 'My Tickets', to: '/portal/tickets' },
  { icon: <Plus size={18} />, label: 'New Ticket', to: '/portal/tickets/new' },
  { icon: <FileText size={18} />, label: 'Quotes', to: '/portal/quotes' },
  { icon: <Receipt size={18} />, label: 'Invoices', to: '/portal/invoices' },
];

export function Sidebar({ isAdmin }: { isAdmin: boolean }) {
  const { profile, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const nav = isAdmin ? ADMIN_NAV : CLIENT_NAV;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <aside className={`
      flex flex-col bg-surface-950 border-r border-surface-800/50
      transition-all duration-300 ease-in-out flex-shrink-0
      ${collapsed ? 'w-16' : 'w-56'}
    `}>
      {/* Logo */}
      <div className={`flex items-center justify-center px-4 py-5 border-b border-surface-800/50`}>
        <img
          src={maintainaLogo}
          alt="Maintaina"
          className={`object-contain ${collapsed ? 'w-8 h-8' : 'h-12 w-auto max-w-[150px]'}`}
        />
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto">
        {nav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/admin' || item.to === '/portal'}
            className={({ isActive }) => `
              flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm
              transition-all duration-150 group
              ${collapsed ? 'justify-center' : ''}
              ${isActive
                ? 'bg-brand-600/15 text-brand-400'
                : 'text-surface-400 hover:text-surface-100 hover:bg-surface-800/50'
              }
            `}
            title={collapsed ? item.label : undefined}
          >
            <span className="flex-shrink-0">{item.icon}</span>
            {!collapsed && <span className="truncate">{item.label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-2 border-t border-surface-800/50 space-y-0.5">
        {/* Collapse toggle */}
        <button
          onClick={() => setCollapsed(c => !c)}
          className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-surface-500 hover:text-surface-300 hover:bg-surface-800/50 transition-all text-sm ${collapsed ? 'justify-center' : ''}`}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <ChevronLeft size={16} className={`transition-transform duration-300 ${collapsed ? 'rotate-180' : ''}`} />
          {!collapsed && <span>Collapse</span>}
        </button>

        {/* User + logout */}
        <div className={`flex items-center gap-2 px-3 py-2 ${collapsed ? 'justify-center' : ''}`}>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-surface-300 truncate">{profile?.displayName}</p>
              <p className="text-xs text-surface-600 truncate">{profile?.role}</p>
            </div>
          )}
          <button
            onClick={handleLogout}
            className="p-1.5 rounded-lg text-surface-500 hover:text-red-400 hover:bg-red-400/10 transition-all"
            title="Sign out"
          >
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </aside>
  );
}
