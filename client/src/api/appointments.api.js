import api from './client.js';

export const appointmentsApi = {
  list: (params) => api.get('/appointments', { params }),
  getById: (id) => api.get(`/appointments/${id}`),
  book: (data) => api.post('/appointments', data),
  update: (id, data) => api.put(`/appointments/${id}`, data),
  cancel: (id, reason) => api.delete(`/appointments/${id}`, { data: { reason } }),
  markArrived: (id) => api.post(`/appointments/${id}/arrive`),
  markCompleted: (id, data) => api.post(`/appointments/${id}/complete`, data),
};
