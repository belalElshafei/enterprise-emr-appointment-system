import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { appointmentsApi } from '../api/appointments.api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useDebounce } from '../hooks/useDebounce.js';
import { DataTable } from '../components/common/DataTable.jsx';
import { Pagination } from '../components/common/Pagination.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { Button } from '../components/common/Button.jsx';
import { Input } from '../components/common/Input.jsx';
import { Modal } from '../components/common/Modal.jsx';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import {
  Search,
  Filter,
  CheckCircle,
  Clock,
  XCircle,
  FileText,
  AlertCircle,
  Calendar,
} from 'lucide-react';

export const AppointmentsListPage = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Filters & Pagination state
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState('date');
  const [sortOrder, setSortOrder] = useState('asc');

  const debouncedSearch = useDebounce(search, 350);

  // Modals state
  const [cancelModal, setCancelModal] = useState({ isOpen: false, appointment: null, reason: '' });
  const [completeModal, setCompleteModal] = useState({ isOpen: false, appointment: null, notes: '' });
  const [detailsModal, setDetailsModal] = useState({ isOpen: false, appointment: null });

  // Query appointments
  const { data: apptsRes, isLoading } = useQuery({
    queryKey: [
      'appointments',
      page,
      limit,
      debouncedSearch,
      status,
      startDate,
      endDate,
      sortBy,
      sortOrder,
    ],
    queryFn: () =>
      appointmentsApi.list({
        page,
        limit,
        search: debouncedSearch || undefined,
        status: status || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        sortBy,
        order: sortOrder,
      }),
  });

  const appointments = apptsRes?.data || [];
  const meta = apptsRes?.meta || { page: 1, limit: 10, total: 0, totalPages: 1 };

  // Mutations
  const arriveMutation = useMutation({
    mutationFn: (id) => appointmentsApi.markArrived(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
  });

  const completeMutation = useMutation({
    mutationFn: ({ id, notes }) => appointmentsApi.markCompleted(id, { notes }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      setCompleteModal({ isOpen: false, appointment: null, notes: '' });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }) => appointmentsApi.cancel(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      setCancelModal({ isOpen: false, appointment: null, reason: '' });
    },
  });

  const handleSort = (key) => {
    if (sortBy === key) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(key);
      setSortOrder('asc');
    }
  };

  const columns = [
    {
      title: 'Date & Time',
      sortKey: 'date',
      render: (row) => (
        <div>
          <div className="font-semibold text-slate-900">{row.date}</div>
          <div className="text-xs text-sky-700 font-mono">
            {row.slotStart} - {row.slotEnd}
          </div>
        </div>
      ),
    },
    {
      title: 'Patient',
      sortKey: 'patientName',
      render: (row) => (
        <div>
          <div className="font-semibold text-slate-900">
            {row.patient?.name || row.patientName}
          </div>
          <div className="text-xs text-slate-500 font-mono">
            {row.patient?.patientId || ''} • {row.patient?.mobile || row.patientMobile}
          </div>
        </div>
      ),
    },
    ...(user?.role !== 'DOCTOR'
      ? [
          {
            title: 'Doctor',
            render: (row) => (
              <div>
                <div className="font-medium text-slate-900">
                  {row.doctor?.user?.name || row.doctorName}
                </div>
                <div className="text-xs text-slate-400">
                  {row.department?.name || row.departmentName}
                </div>
              </div>
            ),
          },
        ]
      : []),
    {
      title: 'Purpose',
      render: (row) => (
        <span className="text-xs text-slate-700 max-w-xs truncate block" title={row.purpose}>
          {row.purpose}
        </span>
      ),
    },
    {
      title: 'Status',
      sortKey: 'status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      title: 'Actions',
      render: (row) => {
        const isScheduled = row.status === 'SCHEDULED';
        const isArrived = row.status === 'ARRIVED';
        const isCompleted = row.status === 'COMPLETED';
        const isCancelled = row.status === 'CANCELLED';

        return (
          <div className="flex items-center gap-1.5">
            {/* View Notes / Details */}
            <Button
              variant="ghost"
              size="sm"
              icon={FileText}
              onClick={() => setDetailsModal({ isOpen: true, appointment: row })}
            />

            {/* Receptionist/Admin: Mark Arrived */}
            {user?.role !== 'DOCTOR' && isScheduled && (
              <Button
                variant="outline"
                size="sm"
                className="text-amber-700 border-amber-200 hover:bg-amber-50"
                onClick={() => arriveMutation.mutate(row._id)}
                isLoading={arriveMutation.isPending}
              >
                Arrive
              </Button>
            )}

            {/* Doctor/Admin: Mark Completed */}
            {(user?.role === 'DOCTOR' || user?.role === 'SUPER_ADMIN') && isArrived && (
              <Button
                variant="success"
                size="sm"
                onClick={() =>
                  setCompleteModal({ isOpen: true, appointment: row, notes: row.notes || '' })
                }
              >
                Complete
              </Button>
            )}

            {/* Cancel (active states only) */}
            {(isScheduled || isArrived) && (
              <Button
                variant="ghost"
                size="sm"
                className="text-rose-600 hover:bg-rose-50"
                onClick={() =>
                  setCancelModal({ isOpen: true, appointment: row, reason: '' })
                }
              >
                Cancel
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div>
        <h2 className="text-2xl font-bold text-slate-900">
          {user?.role === 'DOCTOR' ? 'My Patient Appointments' : 'All Appointments'}
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Search, filter, and manage consultation workflow status.
        </p>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Input
            icon={Search}
            placeholder="Search patient, doctor, phone..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            <option value="">All Statuses</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="ARRIVED">Arrived</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <input
            type="date"
            placeholder="From Date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
          />

          <input
            type="date"
            placeholder="To Date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
      </div>

      {/* Table & Pagination */}
      <div className="space-y-0">
        <DataTable
          columns={columns}
          data={appointments}
          isLoading={isLoading}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSort={handleSort}
          emptyMessage="No appointments matched your query."
        />
        <Pagination
          page={meta.page}
          totalPages={meta.totalPages}
          total={meta.total}
          limit={meta.limit}
          onPageChange={(newPage) => setPage(newPage)}
        />
      </div>

      {/* Cancel Modal with Reason */}
      <Modal
        isOpen={cancelModal.isOpen}
        onClose={() => setCancelModal({ isOpen: false, appointment: null, reason: '' })}
        title="Cancel Appointment"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Cancelling this appointment will release the slot (
            <span className="font-semibold text-slate-900">
              {cancelModal.appointment?.date} {cancelModal.appointment?.slotStart}
            </span>
            ) for re-booking.
          </p>
          <Input
            label="Cancellation Reason"
            required
            placeholder="e.g. Patient requested cancellation"
            value={cancelModal.reason}
            onChange={(e) =>
              setCancelModal({ ...cancelModal, reason: e.target.value })
            }
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCancelModal({ isOpen: false, appointment: null, reason: '' })}
            >
              Back
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={!cancelModal.reason.trim()}
              isLoading={cancelMutation.isPending}
              onClick={() =>
                cancelMutation.mutate({
                  id: cancelModal.appointment._id,
                  reason: cancelModal.reason,
                })
              }
            >
              Confirm Cancellation
            </Button>
          </div>
        </div>
      </Modal>

      {/* Complete Modal with Notes */}
      <Modal
        isOpen={completeModal.isOpen}
        onClose={() => setCompleteModal({ isOpen: false, appointment: null, notes: '' })}
        title="Complete Consultation"
        size="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Add consultation notes and prescriptions before concluding the visit for{' '}
            <span className="font-semibold text-slate-900">
              {completeModal.appointment?.patient?.name || completeModal.appointment?.patientName}
            </span>
            .
          </p>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Consultation & Clinical Notes
            </label>
            <textarea
              rows={4}
              value={completeModal.notes}
              onChange={(e) =>
                setCompleteModal({ ...completeModal, notes: e.target.value })
              }
              placeholder="Diagnosis findings, prescribed medication, follow-up instructions..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCompleteModal({ isOpen: false, appointment: null, notes: '' })}
            >
              Cancel
            </Button>
            <Button
              variant="success"
              size="sm"
              isLoading={completeMutation.isPending}
              onClick={() =>
                completeMutation.mutate({
                  id: completeModal.appointment._id,
                  notes: completeModal.notes,
                })
              }
            >
              Finish Consultation
            </Button>
          </div>
        </div>
      </Modal>

      {/* Details Modal */}
      <Modal
        isOpen={detailsModal.isOpen}
        onClose={() => setDetailsModal({ isOpen: false, appointment: null })}
        title="Appointment Details"
        size="md"
      >
        {detailsModal.appointment && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
              <div>
                <span className="text-xs text-slate-400 block">Status</span>
                <StatusBadge status={detailsModal.appointment.status} />
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Date & Time</span>
                <span className="font-medium text-slate-900">
                  {detailsModal.appointment.date} ({detailsModal.appointment.slotStart} -{' '}
                  {detailsModal.appointment.slotEnd})
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Patient</span>
                <span className="font-medium text-slate-900">
                  {detailsModal.appointment.patient?.name || detailsModal.appointment.patientName}
                </span>
                <span className="text-xs text-slate-500 block">
                  {detailsModal.appointment.patient?.mobile || detailsModal.appointment.patientMobile}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Doctor</span>
                <span className="font-medium text-slate-900">
                  {detailsModal.appointment.doctor?.user?.name || detailsModal.appointment.doctorName}
                </span>
                <span className="text-xs text-slate-500 block">
                  {detailsModal.appointment.department?.name || detailsModal.appointment.departmentName}
                </span>
              </div>
            </div>

            <div>
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                Purpose
              </span>
              <p className="text-slate-800 bg-white p-3 rounded-lg border border-slate-200 text-xs">
                {detailsModal.appointment.purpose || 'General Consultation'}
              </p>
            </div>

            <div>
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                Consultation Notes
              </span>
              <p className="text-slate-800 bg-white p-3 rounded-lg border border-slate-200 text-xs whitespace-pre-wrap">
                {detailsModal.appointment.notes || 'No consultation notes recorded yet.'}
              </p>
            </div>

            {detailsModal.appointment.cancelledReason && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                <span className="font-semibold">Cancellation Reason: </span>
                {detailsModal.appointment.cancelledReason}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
export default AppointmentsListPage;
