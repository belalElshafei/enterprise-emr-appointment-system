import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from '../components/layout/Layout.jsx';
import { ProtectedRoute } from './ProtectedRoute.jsx';
import { RoleGuard } from './RoleGuard.jsx';
import { Skeleton } from '../components/common/Skeleton.jsx';

// Code-split route lazy loading
const LoginPage = lazy(() => import('../pages/LoginPage.jsx'));
const DashboardPage = lazy(() => import('../pages/DashboardPage.jsx'));
const SchedulerPage = lazy(() => import('../pages/SchedulerPage.jsx'));
const BookAppointmentPage = lazy(() => import('../pages/BookAppointmentPage.jsx'));
const AppointmentsListPage = lazy(() => import('../pages/AppointmentsListPage.jsx'));
const StaffManagementPage = lazy(() => import('../pages/StaffManagementPage.jsx'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage.jsx'));

const PageLoader = () => (
  <div className="space-y-4 p-8 max-w-5xl mx-auto">
    <Skeleton className="h-8 w-64" />
    <Skeleton className="h-4 w-96" />
    <div className="pt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
      <Skeleton className="h-32 rounded-xl" />
      <Skeleton className="h-32 rounded-xl" />
      <Skeleton className="h-32 rounded-xl" />
    </div>
  </div>
);

export const AppRoutes = () => {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Public Route */}
        <Route path="/login" element={<LoginPage />} />

        {/* Protected Authenticated Routes */}
        <Route element={<ProtectedRoute />}>
          <Route element={<Layout />}>
            <Route index element={<DashboardPage />} />
            <Route path="scheduler" element={<SchedulerPage />} />
            <Route path="appointments" element={<AppointmentsListPage />} />

            {/* Receptionist & Super Admin only */}
            <Route element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'RECEPTIONIST']} />}>
              <Route path="book" element={<BookAppointmentPage />} />
            </Route>

            {/* Super Admin only */}
            <Route element={<RoleGuard allowedRoles={['SUPER_ADMIN']} />}>
              <Route path="admin/users" element={<StaffManagementPage />} />
            </Route>
          </Route>
        </Route>

        {/* 404 Catch-All */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
};
