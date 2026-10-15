import { User } from '../models/user.model.js';
import { RefreshToken } from '../models/refreshToken.model.js';
import { ApiError } from '../utils/ApiError.js';
import {
  hashToken,
  generateRandomToken,
  generateFamilyId,
  signAccessToken,
} from '../utils/token.js';
import { auditService } from './audit.service.js';
import { AUDIT_ACTIONS } from '../config/constants.js';
import { env } from '../config/env.js';

class AuthService {
  async login({ email, password, userAgent = null, ip = null }) {
    const user = await User.findOne({ email: email.toLowerCase().trim() })
      .select('+passwordHash')
      .populate('doctorProfile');

    if (!user) {
      throw ApiError.unauthorized('Invalid email or password');
    }

    if (!user.isActive) {
      throw ApiError.forbidden('Your account has been deactivated. Please contact support.');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw ApiError.unauthorized('Invalid email or password');
    }

    // Generate tokens
    const accessToken = signAccessToken({
      userId: user._id,
      email: user.email,
      role: user.role,
      doctorProfile: user.doctorProfile ? user.doctorProfile._id : null,
    });

    const rawRefreshToken = generateRandomToken();
    const tokenHash = hashToken(rawRefreshToken);
    const familyId = generateFamilyId();

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + env.JWT_REFRESH_EXPIRY_DAYS);

    await RefreshToken.create({
      tokenHash,
      user: user._id,
      familyId,
      expiresAt,
      userAgent,
      ip,
    });

    // Audit log
    auditService.log({
      user: user._id,
      userEmail: user.email,
      role: user.role,
      action: AUDIT_ACTIONS.LOGIN,
      entity: 'User',
      entityId: user._id,
      metadata: { userAgent },
      ip,
    });

    return {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        doctorProfile: user.doctorProfile,
      },
      accessToken,
      refreshToken: rawRefreshToken,
    };
  }

  async refresh({ rawRefreshToken, userAgent = null, ip = null }) {
    if (!rawRefreshToken) {
      throw ApiError.unauthorized('Refresh token is required');
    }

    const tokenHash = hashToken(rawRefreshToken);
    const existingToken = await RefreshToken.findOne({ tokenHash });

    if (!existingToken) {
      throw ApiError.unauthorized('Invalid refresh token');
    }

    // Reuse detection: If a revoked token is presented, someone is attempting a replay attack.
    // Invalidate ALL tokens belonging to this family.
    if (existingToken.revoked) {
      await RefreshToken.updateMany(
        { familyId: existingToken.familyId },
        { revoked: true, revokedAt: new Date() }
      );
      throw ApiError.unauthorized('Token reuse detected. All sessions revoked for security.');
    }

    if (new Date() > existingToken.expiresAt) {
      throw ApiError.unauthorized('Refresh token has expired');
    }

    const user = await User.findById(existingToken.user).populate('doctorProfile');
    if (!user || !user.isActive) {
      throw ApiError.unauthorized('User not found or account deactivated');
    }

    // Rotate refresh token
    const newRawRefreshToken = generateRandomToken();
    const newTokenHash = hashToken(newRawRefreshToken);

    existingToken.revoked = true;
    existingToken.revokedAt = new Date();
    existingToken.replacedByTokenHash = newTokenHash;
    await existingToken.save();

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + env.JWT_REFRESH_EXPIRY_DAYS);

    await RefreshToken.create({
      tokenHash: newTokenHash,
      user: user._id,
      familyId: existingToken.familyId,
      expiresAt,
      userAgent,
      ip,
    });

    const accessToken = signAccessToken({
      userId: user._id,
      email: user.email,
      role: user.role,
      doctorProfile: user.doctorProfile ? user.doctorProfile._id : null,
    });

    return {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        doctorProfile: user.doctorProfile,
      },
      accessToken,
      refreshToken: newRawRefreshToken,
    };
  }

  async logout({ rawRefreshToken, user = null, ip = null }) {
    if (rawRefreshToken) {
      const tokenHash = hashToken(rawRefreshToken);
      await RefreshToken.findOneAndUpdate(
        { tokenHash },
        { revoked: true, revokedAt: new Date() }
      );
    }

    if (user) {
      auditService.log({
        user: user._id || user.id,
        userEmail: user.email,
        role: user.role,
        action: AUDIT_ACTIONS.LOGOUT,
        entity: 'User',
        entityId: user._id || user.id,
        metadata: {},
        ip,
      });
    }
  }
}

export const authService = new AuthService();
