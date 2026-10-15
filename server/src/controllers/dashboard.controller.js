import { dashboardService } from '../services/dashboard.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getStats = asyncHandler(async (req, res) => {
  const stats = await dashboardService.getStats(req.user);
  return ApiResponse.ok(res, 'Dashboard statistics retrieved successfully', stats);
});
