// Thin wrapper around fetch so every call handles the token and errors the same way.
const TOKEN_KEY = 'stubs.token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

async function request(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  if (res.status === 204) return null;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const api = {
  register: (form) => request('/auth/register', { method: 'POST', body: form }),
  login: (form) => request('/auth/login', { method: 'POST', body: form }),
  searchEvents: (filters) => {
    const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v !== ''));
    return request(`/events/search?${params}`);
  },
  createEvent: (event) => request('/events', { method: 'POST', body: event }),
  updateEvent: (id, event) => request(`/events/${id}`, { method: 'PUT', body: event }),
  deleteEvent: (id) => request(`/events/${id}`, { method: 'DELETE' }),
  addSeats: (id, seats) => request(`/events/${id}/add-seats`, { method: 'POST', body: { seats } }),
  book: (id, tickets) => request(`/events/${id}/book`, { method: 'POST', body: { tickets } }),
  myBookings: () => request('/bookings/me'),
  cancelBooking: (id) => request(`/bookings/${id}/cancel`, { method: 'POST' }),
};
