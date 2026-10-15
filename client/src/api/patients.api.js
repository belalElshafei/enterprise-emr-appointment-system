import api from './client.js';

export const patientsApi = {
  search: (query) => api.get('/patients/search', { params: { q: query } }),
  getById: (id) => api.get(`/patients/${id}`),
  create: (data) => api.post('/patients', data),
};
