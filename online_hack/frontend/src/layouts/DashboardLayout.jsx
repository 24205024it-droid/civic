import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  PlusCircle,
  FileText,
  MapPin,
  Bell,
  User,
  LogOut,
  Menu,
  X,
  Building2,
  Users,
  BarChart3,
  Settings,
  ClipboardList,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';
import api from '../services/api';

const NAV_BY_ROLE = {
  citizen: [
    { to: '/citizen', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/citizen/report', label: 'Report Issue', icon: PlusCircle },
    { to: '/citizen/complaints', label: 'My Complaints', icon: FileText },
    { to: '/citizen/map', label: 'Issue Map', icon: MapPin },
    { to: '/citizen/notifications', label: 'Notifications', icon: Bell, badge: true },
    { to: '/citizen/profile', label: 'Profile', icon: User },
  ],
  officer: [
    { to: '/officer', label: 'Assigned Issues', icon: ClipboardList, end: true },
    { to: '/officer/map', label: 'Issue Map', icon: MapPin },
    { to: '/officer/notifications', label: 'Notifications', icon: Bell, badge: true },
    { to: '/officer/profile', label: 'Profile', icon: User },
  ],
  admin: [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/admin/complaints', label: 'All Complaints', icon: FileText },
    { to: '/admin/map', label: 'Issue Map', icon: MapPin },
    { to: '/admin/departments', label: 'Departments', icon: Building2 },
    { to: '/admin/officers', label: 'Officers', icon: Users },
    { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
    { to: '/admin/verifications', label: 'Verifications', icon: ShieldCheck },
    { to: '/admin/notifications', label: 'Notifications', icon: Bell, badge: true },
    { to: '/admin/settings', label: 'Settings', icon: Settings },
  ],
};

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const navItems = NAV_BY_ROLE[user?.role] || NAV_BY_ROLE.citizen;

  useEffect(() => {
    let active = true;
    const fetchUnread = async () => {
      try {
        const { data } = await api.get('/notifications');
        if (active) setUnreadCount(data.unreadCount || 0);
      } catch {
        // Ignore transient badge fetch errors
      }
    };
    fetchUnread();
    const timer = setInterval(fetchUnread, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const roleBadge =
    user?.role === 'admin'
      ? 'Administrator'
      : user?.role === 'officer'
        ? user?.departmentName || 'Field Officer'
        : 'Citizen';

  const notificationsPath =
    user?.role === 'admin'
      ? '/admin/notifications'
      : user?.role === 'officer'
        ? '/officer/notifications'
        : '/citizen/notifications';

  return (
    <div className="flex min-h-screen bg-surface">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-navy/50 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-navy text-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <Link to="/" onClick={() => setSidebarOpen(false)}>
            <BrandLogo dark />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-brand text-white shadow-sm'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                {item.badge && unreadCount > 0 && (
                  <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-navy">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="mb-3 rounded-lg bg-white/5 px-3 py-2.5">
            <p className="truncate text-sm font-semibold text-white">{user?.fullName}</p>
            <p className="truncate text-xs text-slate-400">{roleBadge}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden items-center gap-2 sm:flex">
              <span className="rounded-full bg-brand-light px-2.5 py-0.5 text-xs font-semibold capitalize text-brand">
                {user?.role} Portal
              </span>
              {user?.departmentName && (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  {user.departmentName}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-sm font-semibold text-navy md:inline">
              {user?.fullName}
            </span>
            {user?.role === 'citizen' && (
              <Link to="/citizen/report" className="btn-primary py-2 text-xs sm:text-sm">
                <PlusCircle className="h-4 w-4" />
                <span className="hidden sm:inline">Report Issue</span>
              </Link>
            )}
            <Link
              to={notificationsPath}
              className="relative rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
