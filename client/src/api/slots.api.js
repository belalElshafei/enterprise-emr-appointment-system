import api from './client.js';

export const slotsApi = {
  getSlots: (params) => api.get('/slots', { params }),
};
