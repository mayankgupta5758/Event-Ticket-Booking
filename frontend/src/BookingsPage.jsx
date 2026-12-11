import { useEffect, useState } from 'react';
import { api } from './api';
import { dateParts, money } from './format';

export default function BookingsPage() {
  const [bookings, setBookings] = useState(null);
  const [error, setError] = useState('');

  const load = () => api.myBookings().then(setBookings).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  async function cancel(id) {
    if (!window.confirm('Cancel this booking? Your tickets go back on sale.')) return;
    try {
      await api.cancelBooking(id);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!bookings) return <p>{error || 'Loading your bookings…'}</p>;
  if (!bookings.length) return <p className="py-10 text-center text-ink/60">You haven't booked anything yet. Head to Events to find a show.</p>;

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="text-flag">{error}</p>}
      {bookings.map((b) => {
        const { month, day, time } = dateParts(b.startsAt);
        const cancelled = b.status === 'cancelled';
        return (
          <article key={b.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 shadow-sm ${cancelled ? 'opacity-60' : ''}`}>
            <div>
              <h3 className="font-display text-xl font-semibold">{b.eventName}</h3>
              <p className="text-sm text-ink/70">{b.venue} · {month} {day}, {time}</p>
              <p className="mt-1 text-sm">{b.tickets} ticket{b.tickets > 1 ? 's' : ''} · {money(b.totalPrice)}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className={`text-sm font-medium ${cancelled ? 'text-flag' : 'text-stub-dark'}`}>{cancelled ? 'Cancelled' : 'Confirmed'}</span>
              {b.canCancel && <button className="btn-ghost" onClick={() => cancel(b.id)}>Cancel</button>}
            </div>
          </article>
        );
      })}
    </div>
  );
}
