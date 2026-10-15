import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { doctorsApi } from '../api/doctors.api.js';
import { departmentsApi } from '../api/departments.api.js';
import { slotsApi } from '../api/slots.api.js';
import { patientsApi } from '../api/patients.api.js';
import { appointmentsApi } from '../api/appointments.api.js';
import { Input } from '../components/common/Input.jsx';
import { Select } from '../components/common/Select.jsx';
import { Button } from '../components/common/Button.jsx';
import { useDebounce } from '../hooks/useDebounce.js';
import {
  UserSearch,
  UserPlus,
  Calendar,
  Clock,
  AlertCircle,
  CheckCircle2,
  Search,
} from 'lucide-react';

export const BookAppointmentPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [patientMode, setPatientMode] = useState('existing'); // 'existing' | 'new'

  // Existing patient state
  const [patientSearch, setPatientSearch] = useState('');
  const [selectedPatient, setSelectedPatient] = useState(null);
  const debouncedSearch = useDebounce(patientSearch, 300);

  // New patient state
  const [newPatient, setNewPatient] = useState({
    name: '',
    mobile: '',
    gender: 'MALE',
    dob: '',
    email: '',
  });

  // Appointment details
  const [departmentId, setDepartmentId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [slotStart, setSlotStart] = useState('');
  const [purpose, setPurpose] = useState('General Consultation');
  const [notes, setNotes] = useState('');

  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Fetch departments
  const { data: deptRes } = useQuery({
    queryKey: ['departments'],
    queryFn: departmentsApi.list,
  });
  const departments = deptRes?.data || [];

  // Fetch doctors (filtered by department)
  const { data: docRes } = useQuery({
    queryKey: ['doctors', departmentId],
    queryFn: () => doctorsApi.list({ departmentId: departmentId || undefined }),
  });
  const doctors = docRes?.data || [];

  // Search existing patients
  const { data: patientsRes } = useQuery({
    queryKey: ['patient-search', debouncedSearch],
    queryFn: () => patientsApi.search(debouncedSearch),
    enabled: patientMode === 'existing' && debouncedSearch.trim().length > 0,
  });
  const searchResults = patientsRes?.data || [];

  // Fetch available slots
  const { data: slotsRes, isLoading: slotsLoading } = useQuery({
    queryKey: ['slots', doctorId, date],
    queryFn: () => slotsApi.getSlots({ doctorId, date }),
    enabled: !!doctorId && !!date,
  });
  const slots = slotsRes?.data?.slots || [];
  const availableSlots = slots.filter((s) => s.status === 'AVAILABLE');

  // Book mutation
  const bookMutation = useMutation({
    mutationFn: appointmentsApi.book,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['slots'] });
      setSuccessMessage('Appointment successfully scheduled!');
      setTimeout(() => {
        navigate('/appointments');
      }, 1500);
    },
    onError: (err) => {
      setFormError(err.message || 'Failed to book appointment');
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setFormError('');
    setSuccessMessage('');

    if (patientMode === 'existing' && !selectedPatient) {
      setFormError('Please search and select an existing patient');
      return;
    }

    if (patientMode === 'new') {
      if (!newPatient.name.trim() || !newPatient.mobile.trim()) {
        setFormError('Patient Name and Mobile number are required');
        return;
      }
    }

    if (!doctorId) {
      setFormError('Please select a doctor');
      return;
    }

    if (!date) {
      setFormError('Please select an appointment date');
      return;
    }

    if (!slotStart) {
      setFormError('Please select an available time slot');
      return;
    }

    const payload = {
      doctorId,
      departmentId: departmentId || undefined,
      date,
      slotStart,
      purpose,
      notes,
    };

    if (patientMode === 'existing') {
      payload.existingPatientId = selectedPatient._id;
    } else {
      payload.newPatient = newPatient;
    }

    bookMutation.mutate(payload);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Book New Appointment</h2>
        <p className="text-sm text-slate-500 mt-1">
          Schedule an in-person clinic consultation for an existing or new patient.
        </p>
      </div>

      {formError && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      {successMessage && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-emerald-600" />
          <span>{successMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Step 1: Patient Selection */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <h3 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-3">
            1. Patient Information
          </h3>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setPatientMode('existing')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-medium border transition-colors ${
                patientMode === 'existing'
                  ? 'bg-sky-50 border-sky-500 text-sky-700'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <UserSearch className="w-4 h-4" />
              Existing Patient
            </button>
            <button
              type="button"
              onClick={() => setPatientMode('new')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-medium border transition-colors ${
                patientMode === 'new'
                  ? 'bg-sky-50 border-sky-500 text-sky-700'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              Register New Patient
            </button>
          </div>

          {patientMode === 'existing' ? (
            <div className="space-y-3 pt-2">
              <Input
                label="Search by Name, Mobile, or Patient ID"
                icon={Search}
                placeholder="Type name, phone or PT-..."
                value={patientSearch}
                onChange={(e) => {
                  setPatientSearch(e.target.value);
                  setSelectedPatient(null);
                }}
              />

              {searchResults.length > 0 && !selectedPatient && (
                <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 bg-white shadow-xs">
                  {searchResults.map((p) => (
                    <button
                      key={p._id}
                      type="button"
                      onClick={() => {
                        setSelectedPatient(p);
                        setPatientSearch(`${p.name} (${p.patientId})`);
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-sky-50/80 flex items-center justify-between text-xs transition-colors"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">{p.name}</span>
                        <span className="ml-2 font-mono text-slate-400">[{p.patientId}]</span>
                      </div>
                      <span className="text-slate-500">{p.mobile}</span>
                    </button>
                  ))}
                </div>
              )}

              {selectedPatient && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs text-emerald-800">
                  <div>
                    <span className="font-bold">{selectedPatient.name}</span> • ID:{' '}
                    {selectedPatient.patientId} • Phone: {selectedPatient.mobile}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPatient(null)}
                    className="text-xs text-rose-600 hover:underline font-medium"
                  >
                    Change
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <Input
                label="Full Name"
                placeholder="e.g. Jane Doe"
                required
                value={newPatient.name}
                onChange={(e) => setNewPatient({ ...newPatient, name: e.target.value })}
              />

              <Input
                label="Mobile Number"
                placeholder="10-digit mobile"
                required
                value={newPatient.mobile}
                onChange={(e) => setNewPatient({ ...newPatient, mobile: e.target.value })}
              />

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Gender
                </label>
                <select
                  value={newPatient.gender}
                  onChange={(e) => setNewPatient({ ...newPatient, gender: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <Input
                label="Date of Birth"
                type="date"
                value={newPatient.dob}
                onChange={(e) => setNewPatient({ ...newPatient, dob: e.target.value })}
              />
            </div>
          )}
        </div>

        {/* Step 2: Doctor & Department */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <h3 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-3">
            2. Doctor & Department
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Department
              </label>
              <select
                value={departmentId}
                onChange={(e) => {
                  setDepartmentId(e.target.value);
                  setDoctorId('');
                  setSlotStart('');
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="">Select Department (Optional)</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Doctor *
              </label>
              <select
                required
                value={doctorId}
                onChange={(e) => {
                  setDoctorId(e.target.value);
                  setSlotStart('');
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="">Select Doctor</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.specialization})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Step 3: Date & Slot Selection */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <h3 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-3">
            3. Date & Available Slot
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Appointment Date *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setSlotStart('');
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Select Available Slot *
            </label>

            {!doctorId ? (
              <p className="text-xs text-slate-400 italic">Please select a doctor to view slots.</p>
            ) : slotsLoading ? (
              <div className="py-4 text-xs text-slate-500">Loading slots...</div>
            ) : availableSlots.length === 0 ? (
              <p className="text-xs text-rose-500">
                No open slots available for this doctor on {date}.
              </p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                {availableSlots.map((slot) => (
                  <button
                    key={slot.start}
                    type="button"
                    onClick={() => setSlotStart(slot.start)}
                    className={`px-3 py-2 rounded-lg border text-xs font-mono font-medium transition-all ${
                      slotStart === slot.start
                        ? 'border-sky-600 bg-sky-600 text-white shadow-sm ring-2 ring-sky-300'
                        : 'border-slate-200 bg-white hover:border-sky-300 text-slate-800'
                    }`}
                  >
                    {slot.start}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Step 4: Consultation Details */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <h3 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-3">
            4. Consultation Details
          </h3>

          <Input
            label="Purpose of Consultation"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            placeholder="e.g. Follow-up, Routine Checkup, Migraine"
          />

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Notes
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Clinical notes or patient history comments..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4">
          <Button variant="outline" onClick={() => navigate('/appointments')}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={bookMutation.isPending}
            disabled={!slotStart}
          >
            Schedule Appointment
          </Button>
        </div>
      </form>
    </div>
  );
};
export default BookAppointmentPage;
