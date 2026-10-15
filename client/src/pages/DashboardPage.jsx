import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { dashboardApi } from '../api/dashboard.api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Link } from 'react-router-dom';
import {
  CalendarCheck,
  Clock,
  CheckCircle,
  XCircle,
  Users,
  PlusCircle,
  CalendarDays,
  ArrowRight,
} from 'lucide-react';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { Button } from '../components/common/Button.jsx';
import { Skeleton } from '../components/common/Skeleton.jsx';

export const DashboardPage = () => {
  const { user } = useAuth();

  const { data: statsRes, isLoading } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: dashboardApi.getStats,
    refetchInterval: 15000, // Background polling fallback
  });

  const stats = statsRes?.data?.metrics || {};
  const upcoming = statsRes?.data?.upcomingAppointments || [];

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-sky-700 via-sky-600 to-indigo-700 rounded-2xl p-6 lg:p-8 text-white shadow-md flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <span className="inline-block px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-xs font-semibold mb-3">
            {user?.role} Portal
          </span>
          <h2 className="text-2xl lg:text-3xl font-bold">Welcome back, {user?.name}</h2>
          <p className="text-sky-100 text-sm mt-1 max-w-xl">
            {user?.role === 'DOCTOR'
              ? 'Here is your appointment schedule and patient consultation overview for today.'
              : 'Monitor clinic appointments, manage doctor schedules, and track patient arrivals in real-time.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link to="/scheduler">
            <Button variant="secondary" size="md" icon={CalendarDays}>
              View Slots
            </Button>
          </Link>
          {user?.role !== 'DOCTOR' && (
            <Link to="/book">
              <Button
                variant="primary"
                size="md"
                icon={PlusCircle}
                className="bg-white text-sky-700 hover:bg-sky-50 shadow-none border-0"
              >
                Book Appointment
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Today
            </span>
            <div className="p-2 rounded-lg bg-sky-50 text-sky-600">
              <CalendarCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {isLoading ? <Skeleton className="h-8 w-16" /> : stats.totalToday || 0}
          </div>
          <p className="text-xs text-slate-400 mt-1">Appointments scheduled today</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Arrived
            </span>
            <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-amber-700">
            {isLoading ? <Skeleton className="h-8 w-16" /> : stats.arrived || 0}
          </div>
          <p className="text-xs text-slate-400 mt-1">Patients checked in clinic</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Completed
            </span>
            <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
              <CheckCircle className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-emerald-700">
            {isLoading ? <Skeleton className="h-8 w-16" /> : stats.completed || 0}
          </div>
          <p className="text-xs text-slate-400 mt-1">Consultations finished</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Cancelled
            </span>
            <div className="p-2 rounded-lg bg-rose-50 text-rose-600">
              <XCircle className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-rose-700">
            {isLoading ? <Skeleton className="h-8 w-16" /> : stats.cancelled || 0}
          </div>
          <p className="text-xs text-slate-400 mt-1">Cancelled bookings</p>
        </div>
      </div>

      {/* Today's Upcoming Queue */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Today's Appointment Queue</h3>
            <p className="text-xs text-slate-500 mt-0.5">Live list of active appointments for today</p>
          </div>
          <Link
            to="/appointments"
            className="text-xs font-semibold text-sky-600 hover:text-sky-700 flex items-center gap-1"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="divide-y divide-slate-100">
          {isLoading ? (
            <div className="p-6 space-y-3">
              <Skeleton className="h-6 w-full" />
              <Skeleton className="h-6 w-full" />
              <Skeleton className="h-6 w-full" />
            </div>
          ) : upcoming.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No appointments queued for today yet.
            </div>
          ) : (
            upcoming.map((appt) => (
              <div
                key={appt._id}
                className="p-4 hover:bg-slate-50 flex items-center justify-between transition-colors"
              >
                <div className="flex items-center gap-4">
                  <div className="flex flex-col items-center justify-center bg-slate-100 px-3 py-1.5 rounded-lg text-slate-700 font-mono text-xs font-semibold">
                    <span>{appt.slotStart}</span>
                    <span className="text-[10px] text-slate-400">to {appt.slotEnd}</span>
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900">
                      {appt.patient?.name || appt.patientName}
                    </h4>
                    <p className="text-xs text-slate-500">
                      {appt.patient?.mobile || appt.patientMobile} • {appt.purpose}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right hidden sm:block">
                    <p className="text-xs font-medium text-slate-700">
                      {appt.doctor?.user?.name || appt.doctorName}
                    </p>
                  </div>
                  <StatusBadge status={appt.status} />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
export default DashboardPage;
