import axios from 'axios';

/**
 * Shared Axios instance.
 * - Production (e.g. Vercel): set VITE_API_URL to the deployed API, e.g. https://<your-api>.onrender.com/api
 * - Local development: falls back to the Express server on port 5000.
 * VITE_* values are baked into the build and visible in the browser, so never put secrets in them.
 */
const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');

const api = axios.create({
  baseURL: API_URL,
  timeout: 15000,
});

// ---- Auth token -------------------------------------------------------------
// The JWT is kept in localStorage so a refresh keeps the user signed in.
// It is only ever sent to our own API in the Authorization header.
const TOKEN_KEY = 'shopera_token';

export const tokenStore = {
  get() {
    try {
      return window.localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token) {
    try {
      if (token) window.localStorage.setItem(TOKEN_KEY, token);
      else window.localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* storage disabled - session lasts until the tab closes */
    }
  },
};

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Lets AuthContext sign the user out when the server says the token is no longer valid.
let onUnauthorized = null;
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const isAuthCall = error?.config?.url?.startsWith('/auth/login') || error?.config?.url?.startsWith('/auth/register');
    if (error?.response?.status === 401 && tokenStore.get() && !isAuthCall && onUnauthorized) onUnauthorized();
    return Promise.reject(error);
  }
);

/** Turns any Axios error into a friendly message for the UI. */
export function getErrorMessage(error) {
  const data = error?.response?.data;
  if (data?.errors?.length) return data.errors[0].message;
  if (data?.message) return data.message;
  if (error?.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
  if (error?.request) return 'Could not reach the Shopera server. Is the backend running?';
  return 'Something went wrong. Please try again.';
}

/** Field-level validation errors from the API as { field: message }. */
export function getFieldErrors(error) {
  const list = error?.response?.data?.errors || [];
  return Object.fromEntries(list.filter((e) => e.field).map((e) => [e.field, e.message]));
}

export default api;
