import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('docuvault_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const isAuthEndpoint =
      error.config?.url?.includes('/auth/login') ||
      error.config?.url?.includes('/auth/register');

    if (status === 401 && !isAuthEndpoint) {
      localStorage.removeItem('docuvault_token');
      window.dispatchEvent(new Event('docuvault:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export const getErrorMessage = (err, fallback = 'Something went wrong. Please try again.') => {
  return err?.response?.data?.message || err?.message || fallback;
};

export const authApi = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  updateProfile: (data) => api.put('/auth/profile', data),
  changePassword: (data) => api.put('/auth/password', data),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (data) => api.post('/auth/reset-password', data),
};

export const dashboardApi = {
  stats: () => api.get('/dashboard/stats'),
};

export const documentsApi = {
  list: (params) => api.get('/documents', { params }),
  get: (id) => api.get(`/documents/${id}`),
  upload: (formData, onProgress) =>
    api.post('/documents/upload-multiple', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: onProgress,
    }),
  update: (id, data) => api.put(`/documents/${id}`, data),
  toggleFavorite: (id) => api.patch(`/documents/${id}/favorite`),
  softDelete: (id) => api.delete(`/documents/${id}`),
  restore: (id) => api.post(`/documents/${id}/restore`),
  permanentDelete: (id) => api.delete(`/documents/${id}/permanent`),
  emptyTrash: () => api.delete('/documents/trash/empty'),
  duplicates: () => api.get('/documents/duplicates'),
  downloadBlob: (id) => api.get(`/documents/${id}/download`, { responseType: 'blob' }),
  previewBlob: (id) => api.get(`/documents/${id}/preview`, { responseType: 'blob' }),
  versions: (id) => api.get(`/documents/${id}/versions`),
  uploadVersion: (id, formData) =>
    api.post(`/documents/${id}/versions`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  downloadVersionBlob: (id, versionId) =>
    api.get(`/documents/${id}/versions/${versionId}/download`, { responseType: 'blob' }),
  restoreVersion: (id, versionId) => api.post(`/documents/${id}/versions/${versionId}/restore`),
};

export const foldersApi = {
  list: (params) => api.get('/folders', { params }),
  get: (id) => api.get(`/folders/${id}`),
  create: (data) => api.post('/folders', data),
  update: (id, data) => api.put(`/folders/${id}`, data),
  remove: (id, moveDocsToRoot = false) =>
    api.delete(`/folders/${id}`, { params: { moveDocsToRoot } }),
  moveDocument: (documentId, folderId) =>
    api.post('/folders/move-document', { documentId, folderId }),
};

export const sharesApi = {
  withMe: () => api.get('/shares/with-me'),
  byMe: () => api.get('/shares/by-me'),
  forDocument: (documentId) => api.get(`/shares/document/${documentId}`),
  shareWithUser: (data) => api.post('/shares', data),
  createLink: (data) => api.post('/shares/link', data),
  updatePermission: (shareId, permission) => api.patch(`/shares/${shareId}`, { permission }),
  revoke: (shareId) => api.delete(`/shares/${shareId}`),
  publicInfo: (token) => api.get(`/shares/public/${token}`),
  publicFileUrl: (token, inline = false) =>
    `${API_BASE_URL}/shares/public/${token}/file${inline ? '?inline=true' : ''}`,
};

export const aiApi = {
  status: () => api.get('/ai/status'),
  summarize: (id, regenerate = false) => api.post(`/ai/summarize/${id}`, { regenerate }),
  chat: (data) => api.post('/ai/chat', data),
  semanticSearch: (q) => api.get('/ai/search', { params: { q } }),
  related: (id) => api.get(`/ai/related/${id}`),
  runOcr: (id) => api.post(`/ai/ocr/${id}`),
};

export const activityApi = {
  list: (params) => api.get('/activities', { params }),
};

export const usersApi = {
  search: (q) => api.get('/users/search', { params: { q } }),
};

export default api;
