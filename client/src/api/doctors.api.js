import api from './client.js';

export const doctorsApi = {
  list: (params) => api.get('/doctors', { params }),
  getSchedule: (id) => api.get(`/doctors/${id}/schedule`),
  updateSchedule: (id, data) => api.put(`/doctors/${id}/schedule`, data),
  createDoctor: (data) => api.post('/users/doctors', data),
  createReceptionist: (data) => api.post('/users/receptionists', data),
};
