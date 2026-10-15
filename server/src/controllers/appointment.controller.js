import { appointmentService } from '../services/appointment.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const bookAppointment = asyncHandler(async (req, res) => {
  const ip = req.ip || req.connection.remoteAddress;

  const appointment = await appointmentService.bookAppointment({
    ...req.body,
    currentUser: req.user,
    ip,
  });

  return ApiResponse.created(res, 'Appointment booked successfully', appointment);
});

export const listAppointments = asyncHandler(async (req, res) => {
  const result = await appointmentService.listAppointments(req.query, req.user);
  return ApiResponse.ok(res, 'Appointments retrieved successfully', result.appointments, result.meta);
});

export const getAppointmentById = asyncHandler(async (req, res) => {
  const appointment = await appointmentService.getAppointmentById(req.params.id, req.user);
  return ApiResponse.ok(res, 'Appointment retrieved successfully', appointment);
});

export const updateAppointment = asyncHandler(async (req, res) => {
  const ip = req.ip || req.connection.remoteAddress;
  const appointment = await appointmentService.updateAppointment(
    req.params.id,
    req.body,
    req.user,
    ip
  );
  return ApiResponse.ok(res, 'Appointment updated successfully', appointment);
});

export const cancelAppointment = asyncHandler(async (req, res) => {
  const ip = req.ip || req.connection.remoteAddress;
  const appointment = await appointmentService.cancelAppointment(
    req.params.id,
    req.body.reason,
    req.user,
    ip
  );
  return ApiResponse.ok(res, 'Appointment cancelled successfully', appointment);
});

export const markArrived = asyncHandler(async (req, res) => {
  const ip = req.ip || req.connection.remoteAddress;
  const appointment = await appointmentService.markArrived(req.params.id, req.user, ip);
  return ApiResponse.ok(res, 'Appointment marked as arrived', appointment);
});

export const markCompleted = asyncHandler(async (req, res) => {
  const ip = req.ip || req.connection.remoteAddress;
  const appointment = await appointmentService.markCompleted(
    req.params.id,
    req.body?.notes,
    req.user,
    ip
  );
  return ApiResponse.ok(res, 'Appointment marked as completed', appointment);
});
