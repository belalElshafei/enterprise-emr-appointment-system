import { doctorService } from '../services/doctor.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getDoctors = asyncHandler(async (req, res) => {
  const { departmentId, search } = req.query;
  const doctors = await doctorService.getDoctors({ departmentId, search });
  return ApiResponse.ok(res, 'Doctors retrieved successfully', doctors);
});

export const getDoctorSchedule = asyncHandler(async (req, res) => {
  const schedule = await doctorService.getDoctorSchedule(req.params.id);
  return ApiResponse.ok(res, 'Doctor schedule retrieved successfully', schedule);
});

export const updateDoctorSchedule = asyncHandler(async (req, res) => {
  const schedule = await doctorService.updateDoctorSchedule(
    req.params.id,
    req.body,
    req.user
  );
  return ApiResponse.ok(res, 'Doctor schedule updated successfully', schedule);
});
