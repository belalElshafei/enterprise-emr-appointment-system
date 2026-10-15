import React from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { LogOut, User, Shield, Stethoscope, UserCheck } from 'lucide-react';
import { Button } from '../common/Button.jsx';

export const Navbar = () => {
  const { user, logout } = useAuth();

  const getRoleIcon = () => {
    switch (user?.role) {
      case 'SUPER_ADMIN':
        return <Shield className="w-3.5 h-3.5 text-purple-600" />;
      case 'DOCTOR':
        return <Stethoscope className="w-3.5 h-3.5 text-sky-600" />;
      case 'RECEPTIONIST':
        return <UserCheck className="w-3.5 h-3.5 text-emerald-600" />;
      default:
        return <User className="w-3.5 h-3.5" />;
    }
  };

  const getRoleBadge = () => {
    switch (user?.role) {
      case 'SUPER_ADMIN':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'DOCTOR':
        return 'bg-sky-50 text-sky-700 border-sky-200';
      case 'RECEPTIONIST':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      default:
        return 'bg-slate-100 text-slate-700';
    }
  };

  return (
    <header className="h-16 border-b border-slate-200 bg-white sticky top-0 z-30 px-6 flex items-center justify-between shadow-xs">
      <div className="flex items-center gap-3">
        <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-sky-600 text-white font-bold shadow-sm">
          EMR
        </div>
        <div>
          <h1 className="text-sm font-bold text-slate-900 leading-none">Enterprise EMR</h1>
          <p className="text-[11px] text-slate-500 mt-0.5">Appointment Management System</p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        {user && (
          <div className="flex items-center gap-3 border-r border-slate-200 pr-4">
            <div className="text-right">
              <div className="text-sm font-semibold text-slate-900">{user.name}</div>
              <div className="flex items-center justify-end gap-1.5 mt-0.5">
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border ${getRoleBadge()}`}
                >
                  {getRoleIcon()}
                  {user.role}
                </span>
              </div>
            </div>
            <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-semibold text-sm border border-slate-200">
              {user.name?.charAt(0)}
            </div>
          </div>
        )}

        <Button
          variant="ghost"
          size="sm"
          onClick={logout}
          icon={LogOut}
          className="text-slate-500 hover:text-rose-600"
        >
          Logout
        </Button>
      </div>
    </header>
  );
};
