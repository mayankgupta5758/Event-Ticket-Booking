const { HttpError } = require('./errors');
const { getEvent } = require('./events');

function hasStarted(event) {
  return new Date(event.startsAt).getTime() <= Date.now();
}

function isValidTicketCount(n) {
  return Number.isInteger(n) && n >= 1;
}

// The whole thing runs in one transaction so seats and bookings can't drift apart.
function bookTickets(db, userId, eventId, tickets) {
  return db.transaction(() => {
    const event = getEvent(db, eventId);

    if (!isValidTicketCount(tickets)) throw new HttpError(400, 'Tickets must be a whole number of at least 1');
    if (hasStarted(event)) throw new HttpError(400, 'This event has already started');
    if (tickets > event.seatsAvailable) {
      throw new HttpError(400, `Only ${event.seatsAvailable} seat(s) left`);
    }

    db.prepare('UPDATE events SET seats_available = seats_available - ? WHERE id = ?').run(tickets, eventId);
    const info = db
      .prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price, booked_at, status)
         VALUES (?, ?, ?, ?, ?, 'confirmed')`
      )
      .run(userId, eventId, tickets, event.price * tickets, new Date().toISOString());

    return getBooking(db, info.lastInsertRowid);
  })();
}

function getBooking(db, id) {
  return db
    .prepare(
      `SELECT b.id, b.user_id AS userId, b.event_id AS eventId, b.tickets,
              b.total_price AS totalPrice, b.booked_at AS bookedAt, b.status,
              e.name AS eventName, e.venue, e.starts_at AS startsAt
       FROM bookings b JOIN events e ON e.id = b.event_id WHERE b.id = ?`
    )
    .get(id);
}

function listMyBookings(db, userId) {
  const ids = db.prepare('SELECT id FROM bookings WHERE user_id = ? ORDER BY booked_at DESC').all(userId);
  return ids.map(({ id }) => {
    const booking = getBooking(db, id);
    return { ...booking, canCancel: booking.status === 'confirmed' && !hasStarted(booking) };
  });
}

function cancelBooking(db, userId, bookingId) {
  return db.transaction(() => {
    const booking = getBooking(db, bookingId);
    if (!booking) throw new HttpError(404, 'Booking not found');
    if (booking.userId !== userId) throw new HttpError(403, 'You can only cancel your own bookings');
    if (booking.status === 'cancelled') throw new HttpError(409, 'This booking is already cancelled');
    if (hasStarted(booking)) throw new HttpError(400, 'The event has started, so this booking can no longer be cancelled');

    db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(bookingId);
    db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?').run(booking.tickets, booking.eventId);
    return getBooking(db, bookingId);
  })();
}

module.exports = { bookTickets, listMyBookings, cancelBooking };
