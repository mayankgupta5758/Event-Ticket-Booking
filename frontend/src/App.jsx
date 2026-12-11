import { useState } from 'react';
import { tokenStore } from './api';
import AuthForm from './AuthForm.jsx';
import EventsPage from './EventsPage.jsx';
import BookingsPage from './BookingsPage.jsx';
import AdminPage from './AdminPage.jsx';

const USER_KEY = 'stubs.user';

function loadUser() {
  try {
    return tokenStore.get() ? JSON.parse(localStorage.getItem(USER_KEY)) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [user, setUser] = useState(loadUser);
  const [page, setPage] = useState('events');

  function handleSignedIn({ token, user }) {
    tokenStore.set(token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    setUser(user);
  }

  function logOut() {
    tokenStore.clear();
    localStorage.removeItem(USER_KEY);
    setUser(null);
    setPage('events');
  }

  if (!user) return <AuthForm onSignedIn={handleSignedIn} />;

  const tabs = [['events', 'Events'], ['bookings', 'My bookings'], ...(user.role === 'admin' ? [['admin', 'Manage events']] : [])];

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16">
      <header className="flex flex-wrap items-center justify-between gap-3 py-6">
        <h1 className="font-display text-3xl font-extrabold">Stubs</h1>
        <nav className="flex flex-wrap items-center gap-2">
          {tabs.map(([key, label]) => (
            <button key={key} onClick={() => setPage(key)} aria-current={page === key}
                    className={`rounded-md px-3 py-1.5 text-sm font-medium ${page === key ? 'bg-ink text-white' : 'hover:bg-ink/10'}`}>
              {label}
            </button>
          ))}
          <span className="px-2 text-sm text-ink/60">{user.name}</span>
          <button className="btn-ghost" onClick={logOut}>Log out</button>
        </nav>
      </header>

      {page === 'events' && <EventsPage />}
      {page === 'bookings' && <BookingsPage />}
      {page === 'admin' && <AdminPage />}
    </div>
  );
}
