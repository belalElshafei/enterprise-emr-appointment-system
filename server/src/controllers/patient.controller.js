import { patientService } from '../services/patient.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const searchPatients = asyncHandler(async (req, res) => {
  const query = req.query.q || '';
  const patients = await patientService.searchPatients(query);
  return ApiResponse.ok(res, 'Patients retrieved successfully', patients);
});

export const getPatientById = asyncHandler(async (req, res) => {
  const patient = await patientService.getPatientById(req.params.id);
  return ApiResponse.ok(res, 'Patient retrieved successfully', patient);
});

export const createPatient = asyncHandler(async (req, res) => {
  const patient = await patientService.createPatient(req.body);
  return ApiResponse.created(res, 'Patient registered successfully', patient);
});
