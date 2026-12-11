const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');
const { openDb } = require('../src/db');
const { createApp } = require('../src/app');

process.env.ADMIN_EMAILS = 'admin@test.com';

let db, app, dbFile;
const inDays = (d) => new Date(Date.now() + d * 86400000).toISOString();

beforeEach(() => {
  dbFile = path.join(os.tmpdir(), `tickets-${process.pid}-${Date.now()}-${Math.random()}.db`);
  db = openDb(dbFile);
  app = createApp(db);
});

afterEach(() => {
  db.close();
  fs.unlinkSync(dbFile);
});

async function signUp(email) {
  const res = await request(app).post('/api/auth/register').send({ name: 'Test', email, password: 'secret1' });
  return res.body.token;
}

const asAdmin = () => signUp('admin@test.com');
const asUser = (email = 'user@test.com') => signUp(email);

async function addEvent(token, overrides = {}) {
  const res = await request(app)
    .post('/api/events')
    .set('Authorization', `Bearer ${token}`)
    .send({ code: 'EV1', name: 'Jazz Night', venue: 'Blue Hall', category: 'concert',
            startsAt: inDays(5), price: 20, seatsAvailable: 10, ...overrides });
  return res;
}

const book = (token, id, tickets) =>
  request(app).post(`/api/events/${id}/book`).set('Authorization', `Bearer ${token}`).send({ tickets });

const seatsLeft = (id) => db.prepare('SELECT seats_available AS s FROM events WHERE id = ?').get(id).s;

describe('auth', () => {
  test('register then login returns a token', async () => {
    await signUp('a@test.com');
    const res = await request(app).post('/api/auth/login').send({ email: 'a@test.com', password: 'secret1' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  test('duplicate email is rejected', async () => {
    await signUp('a@test.com');
    const res = await request(app).post('/api/auth/register').send({ name: 'X', email: 'a@test.com', password: 'secret1' });
    expect(res.status).toBe(409);
  });

  test('wrong password is rejected', async () => {
    await signUp('a@test.com');
    const res = await request(app).post('/api/auth/login').send({ email: 'a@test.com', password: 'nope' });
    expect(res.status).toBe(401);
  });

  test('protected routes need a token', async () => {
    expect((await request(app).get('/api/events')).status).toBe(401);
  });
});

describe('events', () => {
  test('only admins can create events', async () => {
    const res = await addEvent(await asUser());
    expect(res.status).toBe(403);
  });

  test('duplicate event code is rejected on create and update', async () => {
    const admin = await asAdmin();
    await addEvent(admin, { code: 'A' });
    const second = (await addEvent(admin, { code: 'B' })).body;

    expect((await addEvent(admin, { code: 'A' })).status).toBe(409);
    const res = await request(app).put(`/api/events/${second.id}`).set('Authorization', `Bearer ${admin}`).send({ code: 'A' });
    expect(res.status).toBe(409);
  });

  test('admin can update and delete', async () => {
    const admin = await asAdmin();
    const { id } = (await addEvent(admin)).body;
    const put = await request(app).put(`/api/events/${id}`).set('Authorization', `Bearer ${admin}`).send({ price: 35 });
    expect(put.body.price).toBe(35);
    const del = await request(app).delete(`/api/events/${id}`).set('Authorization', `Bearer ${admin}`);
    expect(del.status).toBe(204);
  });

  test('list shows only upcoming events', async () => {
    const admin = await asAdmin();
    await addEvent(admin, { code: 'FUT' });
    await addEvent(admin, { code: 'OLD', startsAt: inDays(-2) });
    const res = await request(app).get('/api/events').set('Authorization', `Bearer ${admin}`);
    expect(res.body.map((e) => e.code)).toEqual(['FUT']);
  });

  test('search filters by category, venue and price range', async () => {
    const admin = await asAdmin();
    await addEvent(admin, { code: 'C1', category: 'concert', price: 20 });
    await addEvent(admin, { code: 'S1', category: 'sports', venue: 'Big Arena', price: 80 });
    const get = (qs) => request(app).get(`/api/events/search?${qs}`).set('Authorization', `Bearer ${admin}`);

    expect((await get('category=sports')).body.map((e) => e.code)).toEqual(['S1']);
    expect((await get('venue=arena')).body.map((e) => e.code)).toEqual(['S1']);
    expect((await get('minPrice=10&maxPrice=30')).body.map((e) => e.code)).toEqual(['C1']);
  });

  test('admin can add seats, others cannot', async () => {
    const admin = await asAdmin();
    const user = await asUser();
    const { id } = (await addEvent(admin)).body;
    const ok = await request(app).post(`/api/events/${id}/add-seats`).set('Authorization', `Bearer ${admin}`).send({ seats: 50 });
    expect(ok.body.seatsAvailable).toBe(60);
    const no = await request(app).post(`/api/events/${id}/add-seats`).set('Authorization', `Bearer ${user}`).send({ seats: 5 });
    expect(no.status).toBe(403);
  });
});

describe('booking', () => {
  test('booking reduces seats and stores the total price', async () => {
    const admin = await asAdmin();
    const user = await asUser();
    const { id } = (await addEvent(admin, { price: 25 })).body;

    const res = await book(user, id, 3);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ tickets: 3, totalPrice: 75, status: 'confirmed' });
    expect(seatsLeft(id)).toBe(7);
  });

  test.each([0, -1, 1.5, '2', null, 11])('rejects invalid ticket count %p and leaves seats alone', async (bad) => {
    const admin = await asAdmin();
    const user = await asUser();
    const { id } = (await addEvent(admin)).body;
    const res = await book(user, id, bad);
    expect(res.status).toBe(400);
    expect(seatsLeft(id)).toBe(10);
  });

  test('past events cannot be booked', async () => {
    const admin = await asAdmin();
    const user = await asUser();
    const { id } = (await addEvent(admin, { startsAt: inDays(-1) })).body;
    expect((await book(user, id, 1)).status).toBe(400);
  });

  test('price at booking time is kept when the event price changes later', async () => {
    const admin = await asAdmin();
    const user = await asUser();
    const { id } = (await addEvent(admin, { price: 10 })).body;
    await book(user, id, 2);
    await request(app).put(`/api/events/${id}`).set('Authorization', `Bearer ${admin}`).send({ price: 99 });
    const mine = await request(app).get('/api/bookings/me').set('Authorization', `Bearer ${user}`);
    expect(mine.body[0].totalPrice).toBe(20);
  });
});

describe('cancellation', () => {
  const cancel = (token, id) => request(app).post(`/api/bookings/${id}/cancel`).set('Authorization', `Bearer ${token}`);

  async function bookedEvent() {
    const admin = await asAdmin();
    const user = await asUser();
    const eventId = (await addEvent(admin)).body.id;
    const bookingId = (await book(user, eventId, 4)).body.id;
    return { user, eventId, bookingId };
  }

  test('cancelling returns the seats', async () => {
    const { user, eventId, bookingId } = await bookedEvent();
    const res = await cancel(user, bookingId);
    expect(res.body.status).toBe('cancelled');
    expect(seatsLeft(eventId)).toBe(10);
  });

  test('only the owner can cancel', async () => {
    const { bookingId } = await bookedEvent();
    const other = await asUser('other@test.com');
    expect((await cancel(other, bookingId)).status).toBe(403);
  });

  test('cannot cancel twice', async () => {
    const { user, bookingId } = await bookedEvent();
    await cancel(user, bookingId);
    expect((await cancel(user, bookingId)).status).toBe(409);
  });

  test('cannot cancel after the event started', async () => {
    const { user, eventId, bookingId } = await bookedEvent();
    db.prepare('UPDATE events SET starts_at = ? WHERE id = ?').run(inDays(-1), eventId);
    expect((await cancel(user, bookingId)).status).toBe(400);
  });
});
