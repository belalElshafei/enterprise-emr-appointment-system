import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  LayoutDashboard,
  CalendarDays,
  PlusCircle,
  ClipboardList,
  UserPlus,
  Stethoscope,
} from 'lucide-react';

export const Sidebar = () => {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const isReceptionist = user?.role === 'RECEPTIONIST';
  const isDoctor = user?.role === 'DOCTOR';

  const navItems = [
    {
      to: '/',
      label: 'Dashboard',
      icon: LayoutDashboard,
      show: true,
    },
    {
      to: '/scheduler',
      label: 'Slot Scheduler',
      icon: CalendarDays,
      show: true,
    },
    {
      to: '/book',
      label: 'Book Appointment',
      icon: PlusCircle,
      show: isSuperAdmin || isReceptionist,
    },
    {
      to: '/appointments',
      label: isDoctor ? 'My Appointments' : 'All Appointments',
      icon: ClipboardList,
      show: true,
    },
    {
      to: '/admin/users',
      label: 'Staff Management',
      icon: UserPlus,
      show: isSuperAdmin,
    },
  ];

  return (
    <aside className="w-64 bg-white border-r border-slate-200 min-h-[calc(100vh-4rem)] p-4 flex flex-col justify-between">
      <nav className="space-y-1">
        {navItems
          .filter((item) => item.show)
          .map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-sky-50 text-sky-700 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              <item.icon className="w-4 h-4" />
              <span>{item.label}</span>
            </NavLink>
          ))}
      </nav>

      <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-500">
        <div className="flex items-center gap-2 font-semibold text-slate-700 mb-1">
          <Stethoscope className="w-4 h-4 text-sky-600" />
          <span>Real-time Active</span>
        </div>
        <p>Live schedule updates powered by WebSockets.</p>
      </div>
    </aside>
  );
};
