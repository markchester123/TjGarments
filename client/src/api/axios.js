import axios from 'axios';

// true  = use fake in-memory data (no backend needed yet)
// false = talk to the real Node/MySQL server
// Change it in client/.env  ->  VITE_USE_MOCK=false
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';

const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
});

// Attach the login token to every request
http.interceptors.request.use((config) => {
  try {
    const token = localStorage.getItem('tj_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  } catch {
    /* localStorage unavailable */
  }
  return config;
});

// Show the server's error message (e.g. "Design not approved yet") instead of a generic one
http.interceptors.response.use(
  (res) => res,
  (err) => {
    err.message = err.response?.data?.message || err.message;
    // Token expired or invalid (but not a wrong password on the login form): log out and go to /login
    if (err.response?.status === 401 && !err.config?.url?.startsWith('/auth/')) {
      try {
        localStorage.removeItem('tj_user');
        localStorage.removeItem('tj_token');
      } catch {
        /* ignore */
      }
      if (window.location.pathname !== '/login') window.location.assign('/login');
    }
    return Promise.reject(err);
  }
);

export default http;
