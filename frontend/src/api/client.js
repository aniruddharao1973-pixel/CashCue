import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('cashcue_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      const url = error.config?.url || '';
      const isAuthEndpoint =
        url.includes('/auth/login') ||
        url.includes('/auth/register') ||
        url.includes('/auth/forgot-password');
      if (!isAuthEndpoint) {
        localStorage.removeItem('cashcue_token');
        if (window.location.pathname !== '/auth') {
          window.location.href = '/auth';
        }
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  refresh: () => api.post('/auth/refresh').then((r) => r.data),
  requestPasswordReset: (identifier) =>
    api.post('/auth/forgot-password/request', { identifier }).then((r) => r.data),
  verifyResetOtp: (identifier, otp) =>
    api.post('/auth/forgot-password/verify', { identifier, otp }).then((r) => r.data),
  resetPassword: (payload) =>
    api.post('/auth/forgot-password/reset', payload).then((r) => r.data),
};

export const dashboardApi = {
  summary: () => api.get('/dashboard/summary').then((r) => r.data),
};

export const notificationApi = {
  ingest: (payload) => api.post('/notifications/ingest', payload).then((r) => r.data),
  preview: (payload) => api.post('/notifications/preview', payload).then((r) => r.data),
  logs: () => api.get('/notifications/logs').then((r) => r.data),
};

export const transactionApi = {
  list: (params) => api.get('/transactions', { params }).then((r) => r.data),
  get: (id) => api.get(`/transactions/${id}`).then((r) => r.data),
  create: (payload) => api.post('/transactions', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/transactions/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/transactions/${id}`).then((r) => r.data),
};

export const categoryApi = {
  list: () => api.get('/categories').then((r) => r.data),
  create: (payload) => api.post('/categories', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/categories/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/categories/${id}`).then((r) => r.data),
};

export const bankApi = {
  list: () => api.get('/banks').then((r) => r.data),
  create: (payload) => api.post('/banks', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/banks/${id}`, payload).then((r) => r.data),
  toggleTracking: (id, trackingEnabled) =>
    api.patch(`/banks/${id}/tracking`, { trackingEnabled }).then((r) => r.data),
  transactions: (id) => api.get(`/banks/${id}/transactions`).then((r) => r.data),
  remove: (id) => api.delete(`/banks/${id}`).then((r) => r.data),
};

export const reportApi = {
  daily: (month) => api.get('/reports/daily', { params: { month } }).then((r) => r.data),
  monthly: (year) => api.get('/reports/monthly', { params: { year } }).then((r) => r.data),
  categories: (params) => api.get('/reports/categories', { params }).then((r) => r.data),
  insights: (month) => api.get('/reports/insights', { params: month ? { month } : {} }).then((r) => r.data),
  exportCsv: (params) =>
    api.get('/reports/export/csv', { params, responseType: 'blob' }).then((r) => r.data),
  exportExcel: (params) =>
    api.get('/reports/export/excel', { params, responseType: 'blob' }).then((r) => r.data),
  exportPdf: (params) =>
    api.get('/reports/export/pdf', { params, responseType: 'blob' }).then((r) => r.data),
};

export const eventApi = {
  version: () => api.get('/events/version').then((r) => r.data),
  streamUrl: (token) => `${API_BASE.replace(/\/$/, '')}/events/stream?token=${encodeURIComponent(token)}`,
};

export const settingsApi = {
  get: () => api.get('/settings').then((r) => r.data),
  updateProfile: (payload) => api.put('/settings/profile', payload).then((r) => r.data),
  updatePreferences: (payload) => api.put('/settings/preferences', payload).then((r) => r.data),
  updatePin: (payload) => api.put('/settings/pin', payload).then((r) => r.data),
  verifyPin: (pin) => api.post('/settings/pin/verify', { pin }).then((r) => r.data),
  securityActivity: () => api.get('/settings/security-activity').then((r) => r.data),
  backup: () => api.get('/settings/backup').then((r) => r.data),
  restore: (payload) => api.post('/settings/restore', payload).then((r) => r.data),
};

export default api;
