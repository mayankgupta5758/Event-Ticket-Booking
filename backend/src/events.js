const { HttpError } = require('./errors');

// Column aliases so the API returns camelCase.
const COLUMNS = `id, code, name, venue, category, starts_at AS startsAt,
                 price, seats_available AS seatsAvailable`;

function validateEvent(e) {
  const missing = ['code', 'name', 'venue', 'category', 'startsAt'].filter((f) => !String(e[f] ?? '').trim());
  if (missing.length) throw new HttpError(400, `Missing: ${missing.join(', ')}`);
  if (Number.isNaN(Date.parse(e.startsAt))) throw new HttpError(400, 'startsAt must be a valid date');
  if (typeof e.price !== 'number' || e.price < 0) throw new HttpError(400, 'Price must be 0 or more');
  if (!Number.isInteger(e.seatsAvailable) || e.seatsAvailable < 0) {
    throw new HttpError(400, 'Seats must be a whole number, 0 or more');
  }
}

function assertCodeFree(db, code, ignoreId = -1) {
  const clash = db.prepare('SELECT id FROM events WHERE code = ? AND id != ?').get(code, ignoreId);
  if (clash) throw new HttpError(409, `Event code "${code}" is already in use`);
}

function getEvent(db, id) {
  const event = db.prepare(`SELECT ${COLUMNS} FROM events WHERE id = ?`).get(id);
  if (!event) throw new HttpError(404, 'Event not found');
  return event;
}

function createEvent(db, input) {
  validateEvent(input);
  assertCodeFree(db, input.code);
  const info = db
    .prepare(
      `INSERT INTO events (code, name, venue, category, starts_at, price, seats_available)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(input.code, input.name, input.venue, input.category, input.startsAt, input.price, input.seatsAvailable);
  return getEvent(db, info.lastInsertRowid);
}

function updateEvent(db, id, changes) {
  const merged = { ...getEvent(db, id), ...changes };
  validateEvent(merged);
  assertCodeFree(db, merged.code, id);
  db.prepare(
    `UPDATE events SET code = ?, name = ?, venue = ?, category = ?, starts_at = ?,
       price = ?, seats_available = ? WHERE id = ?`
  ).run(merged.code, merged.name, merged.venue, merged.category, merged.startsAt, merged.price, merged.seatsAvailable, id);
  return getEvent(db, id);
}

function deleteEvent(db, id) {
  getEvent(db, id);
  db.prepare('DELETE FROM events WHERE id = ?').run(id);
}

function addSeats(db, id, seats) {
  if (!Number.isInteger(seats) || seats < 1) throw new HttpError(400, 'Seats to add must be a whole number of at least 1');
  getEvent(db, id);
  db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?').run(seats, id);
  return getEvent(db, id);
}

// Search filters are all optional. Without a date range we only show upcoming events.
function searchEvents(db, q = {}) {
  const where = [];
  const params = [];

  if (q.name) { where.push('name LIKE ?'); params.push(`%${q.name}%`); }
  if (q.venue) { where.push('venue LIKE ?'); params.push(`%${q.venue}%`); }
  if (q.category) { where.push('category = ? COLLATE NOCASE'); params.push(q.category); }
  if (q.minPrice !== undefined && q.minPrice !== '') { where.push('price >= ?'); params.push(Number(q.minPrice)); }
  if (q.maxPrice !== undefined && q.maxPrice !== '') { where.push('price <= ?'); params.push(Number(q.maxPrice)); }

  if (q.from || q.to) {
    if (q.from) { where.push('starts_at >= ?'); params.push(new Date(q.from).toISOString()); }
    if (q.to) { where.push('starts_at <= ?'); params.push(new Date(q.to).toISOString()); }
  } else {
    where.push('starts_at > ?');
    params.push(new Date().toISOString());
  }

  const sql = `SELECT ${COLUMNS} FROM events WHERE ${where.join(' AND ')} ORDER BY starts_at`;
  return db.prepare(sql).all(...params);
}

module.exports = { createEvent, updateEvent, deleteEvent, addSeats, searchEvents, getEvent };
