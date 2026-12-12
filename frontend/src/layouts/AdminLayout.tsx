import {
  CalendarCheck,
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusSquare,
  Ticket,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sideLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
      isActive
        ? 'bg-indigo-600 text-white shadow-sm'
        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
    }`;

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-slate-900 p-4 text-slate-100">
      <div className="space-y-6">
        <Link to="/admin" className="flex items-center gap-2.5 px-2 pt-1">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500 text-white">
            <Ticket className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-base font-bold text-white">EventSphere</span>
            <span className="block text-[11px] font-medium text-indigo-300">Admin Console</span>
          </div>
        </Link>

        <nav className="space-y-1.5" aria-label="Admin sidebar navigation">
          <NavLink to="/admin" end onClick={() => setSidebarOpen(false)} className={sideLinkClass}>
            <LayoutDashboard className="h-4 w-4" />
            Overview
          </NavLink>
          <NavLink
            to="/admin/events"
            onClick={() => setSidebarOpen(false)}
            className={sideLinkClass}
          >
            <CalendarCheck className="h-4 w-4" />
            Manage Events
          </NavLink>
          <NavLink
            to="/admin/events/new"
            onClick={() => setSidebarOpen(false)}
            className={sideLinkClass}
          >
            <PlusSquare className="h-4 w-4" />
            Create Event
          </NavLink>
          <NavLink to="/events" onClick={() => setSidebarOpen(false)} className={sideLinkClass}>
            <Compass className="h-4 w-4" />
            Explore Events
          </NavLink>
        </nav>
      </div>

      <div className="border-t border-slate-800 pt-4 space-y-3">
        <div className="px-2">
          <p className="text-xs font-semibold text-white truncate">{user?.name}</p>
          <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="hidden lg:block w-64 shrink-0">{sidebarContent}</aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shrink-0">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-900/60"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close admin sidebar"
            className="absolute top-4 right-4 rounded-xl bg-white p-2 text-slate-700 shadow"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
          <span className="font-bold text-slate-900">EventSphere Admin</span>
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open admin sidebar"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
