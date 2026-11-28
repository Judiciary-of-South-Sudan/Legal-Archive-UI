import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import type { ApiResponse } from '@/types/api';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';

// Strips the trailing /api/v1 segment to get the backend origin (e.g. http://localhost:8080)
const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1\/?$/, '');

/**
 * Converts a backend-relative path like /api/files/laws/foo.pdf to a usable URL.
 * In dev: returns the path as-is so Vite's proxy forwards it to the backend (same origin, no CORS).
 * In prod: returns an absolute URL using the configured backend origin.
 */
export function resolveFileUrl(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  if (import.meta.env.DEV) return path;
  return `${API_ORIGIN}${path}`;
}

const UPLOAD_TIMEOUT_MS = 5 * 60 * 1000;

// Create axios instance
const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError<ApiResponse<unknown>>(error)) return fallback;
  return error.response?.data?.message || error.response?.data?.error || fallback;
}

// Request interceptor to add auth token
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem('auth_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    // File uploads send the whole PDF, then the API stores it in R2 and extracts its
    // text; a 1.4 MB Act took ~40 s locally. 30 s made the UI report a failure for an
    // upload that succeeded. Allow 5 minutes (slow mobile links) unless set per call.
    if (config.data instanceof FormData && config.timeout === 30000) {
      config.timeout = UPLOAD_TIMEOUT_MS;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      if (error.response.status === 401) {
        const requestUrl = error.config?.url ?? '';
        const isLoginRequest = requestUrl.includes('/auth/login');
        if (!isLoginRequest) {
          localStorage.removeItem('auth_token');
          localStorage.removeItem('auth_user');
          // Don't redirect during the startup token validation call
          const isAuthCheck = requestUrl.includes('/auth/me');
          if (!isAuthCheck) {
            window.location.href = '/login';
          }
        }
      }
      const errorMessage = error.response.data?.message || error.response.data?.error || 'An error occurred';
      console.error('API Error:', errorMessage);
    } else if (error.request) {
      console.error('Network Error:', error.message);
    } else {
      console.error('Error:', error.message);
    }
    return Promise.reject(error);
  }
);

export default apiClient;
