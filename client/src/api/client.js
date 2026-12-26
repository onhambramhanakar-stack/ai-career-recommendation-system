import { demoApiFetch } from '../demoApi.js';

const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';
const BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

export async function apiFetch(path, options = {}) {
  if (DEMO_MODE) {
    return demoApiFetch(path, options);
  }
  const url = path.startsWith('http') ? path : `${BASE_URL}${path}`;
  const headers = {
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };

  const token = localStorage.getItem('ca_token');
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await res.json()
    : await res.text();

  if (!res.ok) {
    const err = new Error(
      (typeof data === 'object' && data?.error) || `Request failed (${res.status})`
    );
    err.status = res.status;
    err.details = typeof data === 'object' ? data?.details : null;
    throw err;
  }

  return data;
}

export function getApiDownloadUrl(path) {
  return `${BASE_URL}${path}`;
}
