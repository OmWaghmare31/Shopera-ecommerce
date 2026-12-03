import api from './api';

/** Auth, cart, wishlist and review calls for signed-in users. */
export const authService = {
  login: (email, password) => api.post('/auth/login', { email, password }).then((r) => r.data),
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data.user),
};

/** Profile + address book. Every call returns the updated user. */
export const profileService = {
  update: (payload) => api.put('/auth/profile', payload).then((r) => r.data.user),
  addAddress: (address) => api.post('/auth/addresses', address).then((r) => r.data),
  updateAddress: (id, address) => api.put(`/auth/addresses/${id}`, address).then((r) => r.data.user),
  deleteAddress: (id) => api.delete(`/auth/addresses/${id}`).then((r) => r.data.user),
  setDefault: (id) => api.put(`/auth/addresses/${id}/default`).then((r) => r.data.user),
};

export const orderService = {
  paymentOptions: () => api.get('/orders/payment-options').then((r) => r.data.data),
  // Only ids, quantities, the address id and the payment method are sent - prices are set by the server.
  place: (payload) => api.post('/orders', payload).then((r) => r.data.data),
  list: (params = {}) => api.get('/orders', { params }).then((r) => r.data),
  get: (id) => api.get(`/orders/${id}`).then((r) => r.data.data),
  cancel: (id, reason) => api.put(`/orders/${id}/cancel`, { reason }).then((r) => r.data.data),
};

export const cartService = {
  get: () => api.get('/cart').then((r) => r.data.data),
  add: (productId, quantity) => api.post('/cart', { productId, quantity }).then((r) => r.data.data),
  update: (productId, quantity) => api.put(`/cart/${productId}`, { quantity }).then((r) => r.data.data),
  remove: (productId) => api.delete(`/cart/${productId}`).then((r) => r.data.data),
  clear: () => api.delete('/cart').then((r) => r.data.data),
};

export const wishlistService = {
  get: () => api.get('/wishlist').then((r) => r.data.data),
  add: (productId) => api.post('/wishlist', { productId }).then((r) => r.data.data),
  remove: (productId) => api.delete(`/wishlist/${productId}`).then((r) => r.data.data),
};

export const reviewService = {
  list: (productId, params = {}) => api.get(`/reviews/${productId}`, { params }).then((r) => r.data),
  create: (payload) => api.post('/reviews', payload).then((r) => r.data),
};
