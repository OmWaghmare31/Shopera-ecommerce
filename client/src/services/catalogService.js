import api from './api';

// Categories rarely change, so the first successful response is reused
// by every component that asks for it (header, menu, footer, homepage).
let categoriesPromise = null;

// All catalogue-related API calls live here, so components never build URLs themselves.
export const catalogService = {
  getHome: () => api.get('/home').then((res) => res.data.data),
  getCategories: () => {
    if (!categoriesPromise) {
      categoriesPromise = api
        .get('/categories')
        .then((res) => res.data.data)
        .catch((err) => {
          categoriesPromise = null; // allow a retry after a failure
          throw err;
        });
    }
    return categoriesPromise;
  },
  getProducts: (params = {}) => api.get('/products', { params }).then((res) => res.data),
  getProduct: (slug) => api.get(`/products/${slug}`).then((res) => res.data),
};
