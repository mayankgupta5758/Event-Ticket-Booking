import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { dateParts, hasStarted, money } from './format';

const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];
const NO_FILTERS = { name: '', venue: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' };

function BookDialog({ event, onClose, onBooked }) {
  const [tickets, setTickets] = useState(1);
  const [error, setError] = useState('');

  async function confirm() {
    try {
      await api.book(event.id, tickets);
      onBooked();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="fixed inset-0 z-10 grid place-items-center bg-ink/50 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-sm space-y-4 rounded-xl bg-white p-6">
        <h3 className="font-display text-xl font-semibold">{event.name}</h3>
        <label className="block text-sm">How many tickets?
          <input className="field mt-1" type="number" min="1" max={event.seatsAvailable} value={tickets}
                 onChange={(e) => setTickets(Number(e.target.value))} />
        </label>
        <p className="text-sm text-ink/70">Total: <strong>{money(event.price * (tickets || 0))}</strong> · {event.seatsAvailable} seats left</p>
        {error && <p role="alert" className="text-sm text-flag">{error}</p>}
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>Not now</button>
          <button className="btn" onClick={confirm}>Book {tickets || ''} ticket{tickets === 1 ? '' : 's'}</button>
        </div>
      </div>
    </div>
  );
}

function EventCard({ event, onBook }) {
  const { month, day, time } = dateParts(event.startsAt);
  const soldOut = event.seatsAvailable === 0;
  const started = hasStarted(event.startsAt);
  const label = started ? 'Started' : soldOut ? 'Sold out' : 'Book';

  return (
    <article className="flex overflow-hidden rounded-xl bg-white shadow-sm">
      <div className="flex w-24 shrink-0 flex-col items-center justify-center bg-stub py-4 text-white">
        <span className="text-sm font-medium">{month}</span>
        <span className="font-display text-4xl font-extrabold leading-none">{day}</span>
        <span className="mt-1 text-xs">{time}</span>
      </div>
      <div className="tear flex flex-1 flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h3 className="font-display text-xl font-semibold">{event.name}</h3>
          <p className="text-sm text-ink/70">{event.venue} · {event.category}</p>
          <p className="mt-1 text-sm">{soldOut ? 'No seats left' : `${event.seatsAvailable} seats left`}</p>
        </div>
        <div className="flex items-center gap-4">
          <span className="font-display text-xl font-semibold">{money(event.price)}</span>
          <button className="btn" disabled={soldOut || started} onClick={() => onBook(event)}>{label}</button>
        </div>
      </div>
    </article>
  );
}

export default function EventsPage() {
  const [filters, setFilters] = useState(NO_FILTERS);
  const [events, setEvents] = useState([]);
  const [error, setError] = useState('');
  const [booking, setBooking] = useState(null);
  const [notice, setNotice] = useState('');

  const load = useCallback(async (f) => {
    try {
      setEvents(await api.searchEvents(f));
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => { load(NO_FILTERS); }, [load]);

  const update = (field) => (e) => setFilters({ ...filters, [field]: e.target.value });

  function handleSearch(e) {
    e.preventDefault();
    load(filters);
  }

  function clearFilters() {
    setFilters(NO_FILTERS);
    load(NO_FILTERS);
  }

  function handleBooked() {
    setBooking(null);
    setNotice('Booked! You can find it under My bookings.');
    load(filters);
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSearch} className="grid gap-3 rounded-xl bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <input className="field" placeholder="Event name" value={filters.name} onChange={update('name')} />
        <input className="field" placeholder="Venue" value={filters.venue} onChange={update('venue')} />
        <select className="field" value={filters.category} onChange={update('category')}>
          <option value="">Any category</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <div className="flex gap-2">
          <input className="field" type="number" min="0" placeholder="Min ₹" value={filters.minPrice} onChange={update('minPrice')} />
          <input className="field" type="number" min="0" placeholder="Max ₹" value={filters.maxPrice} onChange={update('maxPrice')} />
        </div>
        <label className="text-xs">From <input className="field mt-1" type="date" value={filters.from} onChange={update('from')} /></label>
        <label className="text-xs">To <input className="field mt-1" type="date" value={filters.to} onChange={update('to')} /></label>
        <div className="flex items-end gap-2 lg:col-span-2">
          <button className="btn">Search</button>
          <button type="button" className="btn-ghost" onClick={clearFilters}>Clear</button>
        </div>
      </form>

      {notice && <p role="status" className="rounded-md bg-stub/10 px-3 py-2 text-sm text-stub-dark">{notice}</p>}
      {error && <p role="alert" className="text-flag">{error}</p>}

      <div className="space-y-4">
        {events.map((e) => <EventCard key={e.id} event={e} onBook={setBooking} />)}
        {!events.length && !error && <p className="py-10 text-center text-ink/60">No events match. Try widening your filters.</p>}
      </div>

      {booking && <BookDialog event={booking} onClose={() => setBooking(null)} onBooked={handleBooked} />}
    </div>
  );
}
