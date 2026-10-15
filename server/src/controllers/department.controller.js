import { departmentService } from '../services/department.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getAllDepartments = asyncHandler(async (req, res) => {
  const departments = await departmentService.getAllDepartments();
  return ApiResponse.ok(res, 'Departments retrieved successfully', departments);
});
