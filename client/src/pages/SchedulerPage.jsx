import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { doctorsApi } from '../api/doctors.api.js';
import { departmentsApi } from '../api/departments.api.js';
import { slotsApi } from '../api/slots.api.js';
import { appointmentsApi } from '../api/appointments.api.js';
import { patientsApi } from '../api/patients.api.js';
import { useSocket } from '../context/SocketContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { SlotGrid } from '../components/scheduler/SlotGrid.jsx';
import { Select } from '../components/common/Select.jsx';
import { Input } from '../components/common/Input.jsx';
import { Button } from '../components/common/Button.jsx';
import { Modal } from '../components/common/Modal.jsx';
import { Calendar, Stethoscope, Building2, User, Search, PlusCircle, CheckCircle } from 'lucide-react';
import { useDebounce } from '../hooks/useDebounce.js';

export const SchedulerPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { joinSchedulerRoom, leaveSchedulerRoom } = useSocket();
  const queryClient = useQueryClient();

  const todayStr = dayjs().format('YYYY-MM-DD');

  const [date, setDate] = useState(todayStr);
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState(
    user?.role === 'DOCTOR' && user.doctorProfile ? user.doctorProfile : ''
  );
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);

  // Quick booking state
  const [patientSearch, setPatientSearch] = useState('');
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [purpose, setPurpose] = useState('General Consultation');
  const [notes, setNotes] = useState('');
  const [bookingError, setBookingError] = useState('');

  const debouncedPatientSearch = useDebounce(patientSearch, 300);

  // Fetch departments
  const { data: deptRes } = useQuery({
    queryKey: ['departments'],
    queryFn: departmentsApi.list,
  });
  const departments = deptRes?.data || [];

  // Fetch doctors
  const { data: docRes } = useQuery({
    queryKey: ['doctors', selectedDept],
    queryFn: () => doctorsApi.list({ departmentId: selectedDept || undefined }),
  });
  const doctors = docRes?.data || [];

  // Automatically select first doctor if none selected
  useEffect(() => {
    if (user?.role === 'DOCTOR' && user.doctorProfile) {
      setSelectedDoctor(user.doctorProfile);
    } else if (!selectedDoctor && doctors.length > 0) {
      setSelectedDoctor(doctors[0].id);
    }
  }, [doctors, selectedDoctor, user]);

  // Join/leave real-time scheduler room
  useEffect(() => {
    if (selectedDoctor && date) {
      joinSchedulerRoom(selectedDoctor, date);
      return () => {
        leaveSchedulerRoom(selectedDoctor, date);
      };
    }
  }, [selectedDoctor, date, joinSchedulerRoom, leaveSchedulerRoom]);

  // Fetch slots for selected doctor and date
  const { data: slotsRes, isLoading: slotsLoading } = useQuery({
    queryKey: ['slots', selectedDoctor, date],
    queryFn: () => slotsApi.getSlots({ doctorId: selectedDoctor, date }),
    enabled: !!selectedDoctor && !!date,
    refetchInterval: 10000,
  });

  const slots = slotsRes?.data?.slots || [];
  const activeDoctorInfo = doctors.find((d) => d.id === selectedDoctor);

  // Search patients query for modal
  const { data: patientsRes } = useQuery({
    queryKey: ['patients-search', debouncedPatientSearch],
    queryFn: () => patientsApi.search(debouncedPatientSearch),
    enabled: isBookingModalOpen && debouncedPatientSearch.length > 0,
  });
  const patientSearchResults = patientsRes?.data || [];

  // Booking mutation
  const bookMutation = useMutation({
    mutationFn: appointmentsApi.book,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['slots'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      setIsBookingModalOpen(false);
      setSelectedSlot(null);
      setSelectedPatient(null);
      setPatientSearch('');
      setNotes('');
      setBookingError('');
    },
    onError: (err) => {
      setBookingError(err.message || 'Failed to book slot');
    },
  });

  const handleSelectSlot = (slot) => {
    setSelectedSlot(slot);
    // If user is receptionist or admin, open quick book modal
    if (user?.role !== 'DOCTOR') {
      setIsBookingModalOpen(true);
    }
  };

  const handleConfirmBooking = (e) => {
    e.preventDefault();
    if (!selectedPatient) {
      setBookingError('Please search and select a patient');
      return;
    }
    setBookingError('');
    bookMutation.mutate({
      existingPatientId: selectedPatient._id,
      doctorId: selectedDoctor,
      departmentId: activeDoctorInfo?.department?.id,
      date,
      slotStart: selectedSlot.start,
      purpose,
      notes,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Doctor Slot Scheduler</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Real-time schedule view. Green slots are open for appointment booking.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Live Sync Active
            </span>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Select Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Filter by Department
            </label>
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Select Doctor
            </label>
            <select
              value={selectedDoctor}
              onChange={(e) => setSelectedDoctor(e.target.value)}
              disabled={user?.role === 'DOCTOR'}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 disabled:bg-slate-50"
            >
              {doctors.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.name} ({doc.specialization})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Doctor Info Ribbon */}
      {activeDoctorInfo && (
        <div className="bg-sky-50/70 border border-sky-100 rounded-xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-sky-600 text-white flex items-center justify-center font-bold text-sm shadow-xs">
              Dr
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{activeDoctorInfo.name}</h3>
              <p className="text-xs text-sky-700">
                {activeDoctorInfo.specialization} • {activeDoctorInfo.department?.name}
              </p>
            </div>
          </div>

          <div className="text-right text-xs text-slate-500">
            <span>Date: </span>
            <span className="font-semibold text-slate-800">{dayjs(date).format('dddd, MMMM D, YYYY')}</span>
          </div>
        </div>
      )}

      {/* Slot Grid Container */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        {slotsLoading ? (
          <div className="py-16 text-center">
            <div className="w-8 h-8 border-4 border-sky-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm text-slate-500">Loading doctor slot schedule...</p>
          </div>
        ) : (
          <SlotGrid
            slots={slots}
            selectedSlot={selectedSlot}
            onSelectSlot={handleSelectSlot}
          />
        )}
      </div>

      {/* Quick Booking Modal */}
      <Modal
        isOpen={isBookingModalOpen}
        onClose={() => {
          setIsBookingModalOpen(false);
          setBookingError('');
        }}
        title={`Book Slot: ${selectedSlot?.start} - ${selectedSlot?.end}`}
        size="md"
      >
        <form onSubmit={handleConfirmBooking} className="space-y-4">
          {bookingError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {bookingError}
            </div>
          )}

          <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500">Doctor:</span>
              <span className="font-semibold text-slate-900">{activeDoctorInfo?.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Date:</span>
              <span className="font-semibold text-slate-900">{date}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Slot:</span>
              <span className="font-semibold text-sky-700 font-mono">
                {selectedSlot?.start} - {selectedSlot?.end}
              </span>
            </div>
          </div>

          {/* Search Existing Patient */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Search Patient (Name, ID, or Mobile) *
            </label>
            <Input
              icon={Search}
              placeholder="e.g. Arthur Dent or 987654..."
              value={patientSearch}
              onChange={(e) => {
                setPatientSearch(e.target.value);
                setSelectedPatient(null);
              }}
            />

            {/* Patient search suggestions */}
            {patientSearchResults.length > 0 && !selectedPatient && (
              <div className="mt-2 max-h-40 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100 bg-white shadow-sm">
                {patientSearchResults.map((pt) => (
                  <button
                    key={pt._id}
                    type="button"
                    onClick={() => {
                      setSelectedPatient(pt);
                      setPatientSearch(`${pt.name} (${pt.patientId})`);
                    }}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-sky-50 flex items-center justify-between"
                  >
                    <div>
                      <span className="font-semibold text-slate-900">{pt.name}</span>
                      <span className="text-slate-400 ml-2 font-mono">[{pt.patientId}]</span>
                    </div>
                    <span className="text-slate-500">{pt.mobile}</span>
                  </button>
                ))}
              </div>
            )}

            {selectedPatient && (
              <div className="mt-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between">
                <div>
                  <span className="font-semibold">Selected: </span>
                  {selectedPatient.name} ({selectedPatient.mobile})
                </div>
                <CheckCircle className="w-4 h-4 text-emerald-600" />
              </div>
            )}
          </div>

          <Input
            label="Consultation Purpose"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            placeholder="e.g. Regular Follow-up, Chest Discomfort"
          />

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Internal Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any clinical remarks or special instructions"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsBookingModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={bookMutation.isPending}
              disabled={!selectedPatient}
            >
              Confirm Booking
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
export default SchedulerPage;
