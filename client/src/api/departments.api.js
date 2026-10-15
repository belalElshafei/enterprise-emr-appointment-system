import api from './client.js';

export const departmentsApi = {
  list: () => api.get('/departments'),
};
