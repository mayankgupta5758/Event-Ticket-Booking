import { useEffect, useState } from 'react';
import { api } from './api';
import { dateParts, money, toLocalInput } from './format';

const EMPTY = { code: '', name: '', venue: '', category: 'concert', startsAt: '', price: '', seatsAvailable: '' };

export default function AdminPage() {
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');

  const load = () => api.searchEvents({}).then(setEvents).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function save(e) {
    e.preventDefault();
    setError('');
    const payload = {
      ...form,
      startsAt: new Date(form.startsAt).toISOString(),
      price: Number(form.price),
      seatsAvailable: Number(form.seatsAvailable),
    };
    try {
      if (editingId) await api.updateEvent(editingId, payload);
      else await api.createEvent(payload);
      setForm(EMPTY);
      setEditingId(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  function startEdit(event) {
    setEditingId(event.id);
    setForm({ ...event, startsAt: toLocalInput(event.startsAt) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function remove(event) {
    if (!window.confirm(`Delete "${event.name}"? Its bookings will be removed too.`)) return;
    await api.deleteEvent(event.id).catch((err) => setError(err.message));
    load();
  }

  async function addSeats(event) {
    const answer = window.prompt('How many seats should we add?', '10');
    if (!answer) return;
    try {
      await api.addSeats(event.id, Number(answer));
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-8">
      <form onSubmit={save} className="grid gap-3 rounded-xl bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-3">
        <h2 className="font-display text-xl font-semibold sm:col-span-2 lg:col-span-3">{editingId ? 'Edit event' : 'Add an event'}</h2>
        <input className="field" placeholder="Event code (unique)" value={form.code} onChange={update('code')} required />
        <input className="field" placeholder="Name" value={form.name} onChange={update('name')} required />
        <input className="field" placeholder="Venue" value={form.venue} onChange={update('venue')} required />
        <select className="field" value={form.category} onChange={update('category')}>
          {['concert', 'conference', 'sports', 'theatre'].map((c) => <option key={c}>{c}</option>)}
        </select>
        <input className="field" type="datetime-local" value={form.startsAt} onChange={update('startsAt')} required />
        <input className="field" type="number" min="0" placeholder="Ticket price ₹" value={form.price} onChange={update('price')} required />
        <input className="field" type="number" min="0" placeholder="Seats" value={form.seatsAvailable} onChange={update('seatsAvailable')} required />
        <div className="flex gap-2 sm:col-span-2 lg:col-span-2">
          <button className="btn">{editingId ? 'Save changes' : 'Add event'}</button>
          {editingId && <button type="button" className="btn-ghost" onClick={() => { setEditingId(null); setForm(EMPTY); }}>Cancel edit</button>}
        </div>
        {error && <p role="alert" className="text-sm text-flag sm:col-span-2 lg:col-span-3">{error}</p>}
      </form>

      <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-ink/10 text-ink/60">
            <tr><th className="p-3">Code</th><th className="p-3">Event</th><th className="p-3">When</th><th className="p-3">Price</th><th className="p-3">Seats</th><th className="p-3" /></tr>
          </thead>
          <tbody>
            {events.map((ev) => {
              const { month, day, time } = dateParts(ev.startsAt);
              return (
                <tr key={ev.id} className="border-b border-ink/5">
                  <td className="p-3">{ev.code}</td>
                  <td className="p-3 font-medium">{ev.name}<div className="font-normal text-ink/60">{ev.venue}</div></td>
                  <td className="p-3">{month} {day}, {time}</td>
                  <td className="p-3">{money(ev.price)}</td>
                  <td className="p-3">{ev.seatsAvailable}</td>
                  <td className="space-x-2 whitespace-nowrap p-3 text-right">
                    <button className="btn-ghost" onClick={() => addSeats(ev)}>Add seats</button>
                    <button className="btn-ghost" onClick={() => startEdit(ev)}>Edit</button>
                    <button className="btn-ghost text-flag" onClick={() => remove(ev)}>Delete</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
