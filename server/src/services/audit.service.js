import { AuditLog } from '../models/auditLog.model.js';
import { logger } from '../utils/logger.js';

class AuditService {
  /**
   * Log an audit event asynchronously without failing the main request.
   *
   * @param {Object} params
   * @param {string|mongoose.Types.ObjectId} [params.user]
   * @param {string} [params.userEmail]
   * @param {string} [params.role]
   * @param {string} params.action - AUDIT_ACTIONS constant
   * @param {string} params.entity - Name of target collection/domain
   * @param {string} [params.entityId] - Target ID
   * @param {Object} [params.metadata] - Non-sensitive context
   * @param {string} [params.ip] - Request IP
   */
  async log({ user, userEmail, role, action, entity, entityId, metadata = {}, ip = null }) {
    try {
      // Cleanse metadata to ensure no sensitive fields (e.g., passwords, tokens) are ever logged
      const sanitizedMetadata = { ...metadata };
      delete sanitizedMetadata.password;
      delete sanitizedMetadata.passwordHash;
      delete sanitizedMetadata.token;
      delete sanitizedMetadata.refreshToken;
      delete sanitizedMetadata.accessToken;

      await AuditLog.create({
        user: user || null,
        userEmail: userEmail || null,
        role: role || null,
        action,
        entity,
        entityId: entityId ? String(entityId) : null,
        metadata: sanitizedMetadata,
        ip,
        timestamp: new Date(),
      });
    } catch (error) {
      // Non-blocking: audit failure should never break business execution
      logger.error(`Audit logging failure [action=${action}, entity=${entity}]: ${error.message}`);
    }
  }
}

export const auditService = new AuditService();
