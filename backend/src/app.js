const express = require('express');
const cors = require('cors');
const auth = require('./auth');
const events = require('./events');
const bookings = require('./bookings');
const { HttpError } = require('./errors');

function createApp(db) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  const { requireAuth, requireAdmin } = auth;

  // --- auth ---
  app.post('/api/auth/register', (req, res) => res.status(201).json(auth.register(db, req.body)));
  app.post('/api/auth/login', (req, res) => res.json(auth.login(db, req.body)));

  // --- events (everything below needs a token) ---
  app.get('/api/events', requireAuth, (req, res) => res.json(events.searchEvents(db)));
  app.get('/api/events/search', requireAuth, (req, res) => res.json(events.searchEvents(db, req.query)));
  app.post('/api/events', requireAuth, requireAdmin, (req, res) => res.status(201).json(events.createEvent(db, req.body)));
  app.put('/api/events/:id', requireAuth, requireAdmin, (req, res) =>
    res.json(events.updateEvent(db, Number(req.params.id), req.body)));
  app.delete('/api/events/:id', requireAuth, requireAdmin, (req, res) => {
    events.deleteEvent(db, Number(req.params.id));
    res.status(204).end();
  });

  // --- bookings ---
  app.post('/api/events/:id/book', requireAuth, (req, res) =>
    res.status(201).json(bookings.bookTickets(db, req.user.id, Number(req.params.id), req.body.tickets)));
  app.post('/api/events/:id/add-seats', requireAuth, requireAdmin, (req, res) =>
    res.json(events.addSeats(db, Number(req.params.id), req.body.seats)));
  app.get('/api/bookings/me', requireAuth, (req, res) => res.json(bookings.listMyBookings(db, req.user.id)));
  app.post('/api/bookings/:id/cancel', requireAuth, (req, res) =>
    res.json(bookings.cancelBooking(db, req.user.id, Number(req.params.id))));

  // --- errors ---
  app.use((err, req, res, next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on our side' });
  });

  return app;
}

module.exports = { createApp };
