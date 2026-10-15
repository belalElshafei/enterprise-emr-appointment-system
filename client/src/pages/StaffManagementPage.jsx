import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { doctorsApi } from '../api/doctors.api.js';
import { departmentsApi } from '../api/departments.api.js';
import { Input } from '../components/common/Input.jsx';
import { Button } from '../components/common/Button.jsx';
import { Modal } from '../components/common/Modal.jsx';
import { DataTable } from '../components/common/DataTable.jsx';
import { UserPlus, Stethoscope, ShieldCheck, CheckCircle } from 'lucide-react';

export const StaffManagementPage = () => {
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState('doctors'); // 'doctors' | 'receptionists'
  const [isDoctorModalOpen, setIsDoctorModalOpen] = useState(false);
  const [isReceptionistModalOpen, setIsReceptionistModalOpen] = useState(false);

  // Forms state
  const [doctorForm, setDoctorForm] = useState({
    name: '',
    email: '',
    password: 'Password123!',
    departmentId: '',
    specialization: '',
  });

  const [receptionistForm, setReceptionistForm] = useState({
    name: '',
    email: '',
    password: 'Password123!',
  });

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Fetch departments
  const { data: deptRes } = useQuery({
    queryKey: ['departments'],
    queryFn: departmentsApi.list,
  });
  const departments = deptRes?.data || [];

  // Fetch doctors
  const { data: docRes, isLoading } = useQuery({
    queryKey: ['doctors'],
    queryFn: () => doctorsApi.list({}),
  });
  const doctors = docRes?.data || [];

  // Mutations
  const createDoctorMutation = useMutation({
    mutationFn: doctorsApi.createDoctor,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['doctors'] });
      setIsDoctorModalOpen(false);
      setDoctorForm({
        name: '',
        email: '',
        password: 'Password123!',
        departmentId: '',
        specialization: '',
      });
      setSuccess('Doctor profile created with default standard schedule!');
      setError('');
    },
    onError: (err) => {
      setError(err.message || 'Failed to create doctor');
    },
  });

  const createReceptionistMutation = useMutation({
    mutationFn: doctorsApi.createReceptionist,
    onSuccess: () => {
      setIsReceptionistModalOpen(false);
      setReceptionistForm({
        name: '',
        email: '',
        password: 'Password123!',
      });
      setSuccess('Receptionist account registered successfully!');
      setError('');
    },
    onError: (err) => {
      setError(err.message || 'Failed to create receptionist');
    },
  });

  const doctorColumns = [
    {
      title: 'Doctor Name',
      key: 'name',
      render: (row) => <span className="font-semibold text-slate-900">{row.name}</span>,
    },
    {
      title: 'Email',
      key: 'email',
    },
    {
      title: 'Department',
      render: (row) => row.department?.name || 'General',
    },
    {
      title: 'Specialization',
      key: 'specialization',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Staff Administration</h2>
          <p className="text-sm text-slate-500 mt-1">
            Create and manage clinic practitioners and receptionist accounts.
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            variant="outline"
            icon={UserPlus}
            onClick={() => {
              setIsReceptionistModalOpen(true);
              setError('');
            }}
          >
            Add Receptionist
          </Button>
          <Button
            variant="primary"
            icon={Stethoscope}
            onClick={() => {
              setIsDoctorModalOpen(true);
              setError('');
            }}
          >
            Add Doctor
          </Button>
        </div>
      </div>

      {success && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle className="w-5 h-5 text-emerald-600" />
          <span>{success}</span>
        </div>
      )}

      {/* Doctors Table */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-slate-900">Registered Medical Doctors</h3>
        <DataTable
          columns={doctorColumns}
          data={doctors}
          isLoading={isLoading}
          emptyMessage="No doctors registered."
        />
      </div>

      {/* Add Doctor Modal */}
      <Modal
        isOpen={isDoctorModalOpen}
        onClose={() => setIsDoctorModalOpen(false)}
        title="Register New Doctor"
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createDoctorMutation.mutate(doctorForm);
          }}
          className="space-y-4"
        >
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-xs text-rose-700 rounded-lg">
              {error}
            </div>
          )}

          <Input
            label="Doctor Name"
            required
            placeholder="Dr. Gregory House"
            value={doctorForm.name}
            onChange={(e) => setDoctorForm({ ...doctorForm, name: e.target.value })}
          />

          <Input
            label="Email Address"
            type="email"
            required
            placeholder="dr.name@clinic.com"
            value={doctorForm.email}
            onChange={(e) => setDoctorForm({ ...doctorForm, email: e.target.value })}
          />

          <Input
            label="Initial Password"
            type="password"
            required
            value={doctorForm.password}
            onChange={(e) => setDoctorForm({ ...doctorForm, password: e.target.value })}
          />

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Department *
            </label>
            <select
              required
              value={doctorForm.departmentId}
              onChange={(e) =>
                setDoctorForm({ ...doctorForm, departmentId: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="">Select Department</option>
              {departments.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <Input
            label="Specialization"
            required
            placeholder="e.g. Cardiology & Arrhythmia"
            value={doctorForm.specialization}
            onChange={(e) =>
              setDoctorForm({ ...doctorForm, specialization: e.target.value })
            }
          />

          <div className="p-3 bg-sky-50 rounded-lg text-xs text-sky-800">
            Note: Registering a doctor automatically establishes a standard weekly working schedule
            (09:00 - 12:00, 12:00 - 13:00 lunch break, 13:00 - 17:00, 30-min slots).
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setIsDoctorModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={createDoctorMutation.isPending}
            >
              Create Doctor
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Receptionist Modal */}
      <Modal
        isOpen={isReceptionistModalOpen}
        onClose={() => setIsReceptionistModalOpen(false)}
        title="Register New Receptionist"
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createReceptionistMutation.mutate(receptionistForm);
          }}
          className="space-y-4"
        >
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-xs text-rose-700 rounded-lg">
              {error}
            </div>
          )}

          <Input
            label="Staff Name"
            required
            placeholder="Emma Watson"
            value={receptionistForm.name}
            onChange={(e) =>
              setReceptionistForm({ ...receptionistForm, name: e.target.value })
            }
          />

          <Input
            label="Email Address"
            type="email"
            required
            placeholder="reception@clinic.com"
            value={receptionistForm.email}
            onChange={(e) =>
              setReceptionistForm({ ...receptionistForm, email: e.target.value })
            }
          />

          <Input
            label="Initial Password"
            type="password"
            required
            value={receptionistForm.password}
            onChange={(e) =>
              setReceptionistForm({ ...receptionistForm, password: e.target.value })
            }
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setIsReceptionistModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={createReceptionistMutation.isPending}
            >
              Create Receptionist
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
export default StaffManagementPage;
