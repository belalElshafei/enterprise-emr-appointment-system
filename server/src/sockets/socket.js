import { Server } from 'socket.io';
import { verifyAccessToken } from '../utils/token.js';
import { User } from '../models/user.model.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

let ioInstance = null;

export const initSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: env.CORS_ORIGIN,
      credentials: true,
      methods: ['GET', 'POST'],
    },
    pingTimeout: 60000,
  });

  // Socket authentication middleware
  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.split(' ')[1];

      if (!token) {
        return next(new Error('Authentication error: Token required'));
      }

      const decoded = verifyAccessToken(token);
      const user = await User.findById(decoded.userId).populate('doctorProfile');

      if (!user || !user.isActive) {
        return next(new Error('Authentication error: User not authorized or inactive'));
      }

      socket.user = user;
      next();
    } catch (err) {
      logger.warn(`Socket authentication failed: ${err.message}`);
      return next(new Error('Authentication error'));
    }
  });

  io.on('connection', (socket) => {
    logger.info(`Socket connected: ${socket.id} (User: ${socket.user.email}, Role: ${socket.user.role})`);

    // If doctor, automatically join personal doctor room
    if (socket.user.doctorProfile) {
      const doctorRoom = `doctor:${socket.user._id}`;
      socket.join(doctorRoom);
      logger.debug(`Doctor joined room: ${doctorRoom}`);
    }

    // Room subscription for live scheduler updates: scheduler:{doctorId}:{date}
    socket.on('join:scheduler', ({ doctorId, date }) => {
      if (doctorId && date) {
        const roomName = `scheduler:${doctorId}:${date}`;
        socket.join(roomName);
        logger.debug(`Socket ${socket.id} joined scheduler room: ${roomName}`);
      }
    });

    socket.on('leave:scheduler', ({ doctorId, date }) => {
      if (doctorId && date) {
        const roomName = `scheduler:${doctorId}:${date}`;
        socket.leave(roomName);
        logger.debug(`Socket ${socket.id} left scheduler room: ${roomName}`);
      }
    });

    socket.on('disconnect', (reason) => {
      logger.info(`Socket disconnected: ${socket.id} (${reason})`);
    });
  });

  ioInstance = io;
  return io;
};

export const getIO = () => {
  return ioInstance;
};

/**
 * Emit event to scheduler and doctor rooms safely after DB commit.
 */
export const emitAppointmentEvent = (eventName, appointment) => {
  if (!ioInstance || !appointment) return;

  try {
    const doctorId = appointment.doctor?._id || appointment.doctor;
    const date = appointment.date;

    const payload = {
      appointmentId: appointment._id,
      doctorId,
      doctorName: appointment.doctorName,
      patientId: appointment.patient?._id || appointment.patient,
      patientName: appointment.patientName,
      date,
      slotStart: appointment.slotStart,
      slotEnd: appointment.slotEnd,
      status: appointment.status,
      timestamp: new Date().toISOString(),
    };

    // 1. Emit to scheduler viewing room: scheduler:{doctorId}:{date}
    const schedulerRoom = `scheduler:${doctorId}:${date}`;
    ioInstance.to(schedulerRoom).emit(eventName, payload);

    // 2. If doctor user exists, also emit to their personal room
    if (appointment.doctorUserId) {
      ioInstance.to(`doctor:${appointment.doctorUserId}`).emit(eventName, payload);
    }

    logger.debug(`Socket event emitted: ${eventName} to room ${schedulerRoom}`);
  } catch (err) {
    logger.error(`Error emitting socket event ${eventName}: ${err.message}`);
  }
};
