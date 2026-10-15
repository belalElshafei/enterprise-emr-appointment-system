import { authService } from '../services/auth.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getRefreshTokenCookieOptions } from '../utils/token.js';

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const userAgent = req.headers['user-agent'];
  const ip = req.ip || req.connection.remoteAddress;

  const result = await authService.login({
    email,
    password,
    userAgent,
    ip,
  });

  // Set httpOnly, secure refresh token cookie
  res.cookie('refreshToken', result.refreshToken, getRefreshTokenCookieOptions());

  return ApiResponse.ok(res, 'Login successful', {
    user: result.user,
    accessToken: result.accessToken,
  });
});

export const refresh = asyncHandler(async (req, res) => {
  // Support refresh token from cookie or body (for non-browser clients)
  const rawRefreshToken = req.cookies.refreshToken || req.body.refreshToken;
  const userAgent = req.headers['user-agent'];
  const ip = req.ip || req.connection.remoteAddress;

  const result = await authService.refresh({
    rawRefreshToken,
    userAgent,
    ip,
  });

  res.cookie('refreshToken', result.refreshToken, getRefreshTokenCookieOptions());

  return ApiResponse.ok(res, 'Token refreshed successfully', {
    user: result.user,
    accessToken: result.accessToken,
  });
});

export const logout = asyncHandler(async (req, res) => {
  const rawRefreshToken = req.cookies.refreshToken || req.body.refreshToken;
  const ip = req.ip || req.connection.remoteAddress;

  await authService.logout({
    rawRefreshToken,
    user: req.user,
    ip,
  });

  res.clearCookie('refreshToken', getRefreshTokenCookieOptions());

  return ApiResponse.ok(res, 'Logged out successfully');
});

export const getCurrentUser = asyncHandler(async (req, res) => {
  return ApiResponse.ok(res, 'Current user retrieved successfully', {
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      doctorProfile: req.user.doctorProfile,
    },
  });
});
