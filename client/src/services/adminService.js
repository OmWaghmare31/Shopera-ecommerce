import api from './api';

/**
 * Admin dashboard API calls. Every /admin endpoint (and product/category writes)
 * is protected server-side by protect + authorize('admin'); the UI guard is only a convenience.
 */
export const adminService = {
  stats: () => api.get('/admin/stats').then((r) => r.data.data),

  products: (params = {}) => api.get('/admin/products', { params }).then((r) => r.data),
  createProduct: (payload) => api.post('/products', payload).then((r) => r.data.data),
  updateProduct: (id, payload) => api.put(`/products/${id}`, payload).then((r) => r.data.data),
  deleteProduct: (id) => api.delete(`/products/${id}`).then((r) => r.data),
  updateStock: (id, stock) => api.patch(`/admin/products/${id}/stock`, { stock }).then((r) => r.data.data),

  categories: () => api.get('/admin/categories').then((r) => r.data.data),
  createCategory: (payload) => api.post('/categories', payload).then((r) => r.data.data),
  updateCategory: (id, payload) => api.put(`/categories/${id}`, payload).then((r) => r.data.data),
  deleteCategory: (id) => api.delete(`/categories/${id}`).then((r) => r.data),

  orders: (params = {}) => api.get('/admin/orders', { params }).then((r) => r.data),
  order: (id) => api.get(`/orders/${id}`).then((r) => r.data.data),
  updateOrderStatus: (id, status, note) => api.put(`/admin/orders/${id}/status`, { status, note }).then((r) => r.data.data),

  users: (params = {}) => api.get('/admin/users', { params }).then((r) => r.data),
  updateRole: (id, role) => api.put(`/admin/users/${id}/role`, { role }).then((r) => r.data.data),

  reviews: (params = {}) => api.get('/admin/reviews', { params }).then((r) => r.data),
  deleteReview: (id) => api.delete(`/admin/reviews/${id}`).then((r) => r.data),
};
