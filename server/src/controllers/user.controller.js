import { userService } from '../services/user.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createDoctor = asyncHandler(async (req, res) => {
  const doctor = await userService.createDoctor({
    ...req.body,
    adminUser: req.user,
  });
  return ApiResponse.created(res, 'Doctor account created successfully', doctor);
});

export const createReceptionist = asyncHandler(async (req, res) => {
  const receptionist = await userService.createReceptionist({
    ...req.body,
    adminUser: req.user,
  });
  return ApiResponse.created(res, 'Receptionist account created successfully', receptionist);
});
