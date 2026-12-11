# Stubs: Event Ticket Booking System

A full-stack app for booking event tickets. Users sign up, search upcoming events, choose how many
tickets to book, and cancel before the event starts. Admins create and manage events and seats.

| Part | Tech |
|------|------|
| Backend | Node.js, Express, SQLite (better-sqlite3), JWT auth, bcrypt |
| Frontend | React (Vite), Tailwind CSS, HTML5, CSS3 |
| Tests | Jest, Supertest (23 tests, see `TEST_REPORT.txt`) |

## Project structure

```
event-ticket-booking/
  backend/
    src/
      server.js     starts the HTTP server
      app.js        routes and error handling
      auth.js       register, login, JWT middleware, admin check
      events.js     event rules: create, update, delete, search, add seats
      bookings.js   booking rules: book, list, cancel
      db.js         SQLite connection and schema
      errors.js     HttpError class
    tests/api.test.js
  frontend/
    src/
      App.jsx          navigation and session
      AuthForm.jsx     login and sign-up
      EventsPage.jsx   search, filters, book dialog
      BookingsPage.jsx my bookings and cancel
      AdminPage.jsx    add, edit, delete events, add seats
      api.js           fetch wrapper that sends the token
  prompts/             AI chat history goes here
  TEST_REPORT.txt
```

## 1. Prerequisites

- Node.js 20 or newer (22 LTS recommended)
- npm
- Git

## 2. Backend setup (port 3000)

Open a terminal in the `backend` folder.

```
npm install
```

Start the server. The `ADMIN_EMAILS` variable decides who becomes an admin (see section 4).

**Windows PowerShell**
```
$env:ADMIN_EMAILS="admin@example.com"
npm run dev
```

**macOS / Linux**
```
ADMIN_EMAILS=admin@example.com npm run dev
```

You should see: `API listening on http://localhost:3000`

| Variable | Default | Meaning |
|----------|---------|---------|
| `ADMIN_EMAILS` | none | Comma separated emails that become admin when they register |
| `PORT` | 3000 | Server port |
| `DB_FILE` | `tickets.db` | SQLite database file (created automatically) |
| `JWT_SECRET` | dev value | Set your own secret in production |

## 3. Frontend setup (port 5173)

Open a second terminal in the `frontend` folder.

```
npm install
npm run dev
```

Open the address it prints (usually http://localhost:5173). Keep the backend running at the same
time. The frontend forwards `/api` calls to `http://localhost:3000`.

## 4. How to create an admin

There is no separate admin sign-up page. A user becomes an admin when they **register with an email
listed in `ADMIN_EMAILS`**.

1. Stop the backend (Ctrl+C) and start it again with `ADMIN_EMAILS` set, for example
   `admin@example.com`. The variable is only read at startup.
2. On the app's login screen, click **New here? Create an account**.
3. Register with exactly `admin@example.com` (any name, password of at least 6 characters).
4. After login you will see an extra tab called **Manage events**. That confirms you are an admin.

For more than one admin, separate emails with commas: `$env:ADMIN_EMAILS="a@x.com,b@x.com"`.

**If the email was registered before you set `ADMIN_EMAILS`:** that account is a normal user, because
the role is saved at sign-up. Either register with a different listed email, or stop the server,
delete `backend/tickets.db`, start again and register once more (this erases all data).

## 5. Admin guide: managing events

Log in as admin and click **Manage events**.

**Add an event**
1. Fill the "Add an event" form: event code (must be unique, e.g. `JAZZ01`), name, venue, category
   (concert, conference, sports, theatre), date and time, ticket price, and number of seats.
2. Use a date in the future. Past events cannot be booked.
3. Click **Add event**. It appears in the table and on the Events tab for everyone.
4. If the code already exists you will see a clear error and nothing is saved.

**Edit an event:** click **Edit** on a row, change the fields, then **Save changes**.

**Add seats:** click **Add seats** on a row and enter a whole number (for example 50).

**Delete an event:** click **Delete** and confirm. Bookings for that event are removed as well.

## 6. User guide: booking tickets

1. **Sign up or log in.** Click **New here? Create an account**, enter name, email and password.
2. **Find an event.** The **Events** tab lists all upcoming events. Use the filters to narrow down:
   name, venue, category, date range, and minimum or maximum price. Click **Search**, or **Clear**
   to reset.
3. **Book.** Click **Book** on an event. A dialog asks how many tickets you want. It shows the
   total price and how many seats are left. Click **Book N tickets** to confirm.
   - The **Book** button is disabled and reads **Sold out** when no seats remain, and **Started**
     when the event time has passed.
   - You cannot book 0 tickets, a fraction, or more than the seats available.
4. **See your bookings.** Open **My bookings**. Each booking shows the event, venue, date, number
   of tickets, total price, and status (Confirmed or Cancelled). The price is locked at the time
   you booked, even if the event price changes later.
5. **Cancel.** Click **Cancel** on a confirmed booking and confirm. Your tickets go back on sale.
   You can only cancel your own bookings, only once, and only before the event starts. After the
   event starts the Cancel button is not shown.

## 7. Business rules

- Event codes are unique (create and update are both checked).
- Tickets must be a whole number, at least 1, and not more than the seats available. Invalid
  requests return an error and seats do not change.
- Past events cannot be booked.
- A booking stores user, event, tickets, total price (price at booking time x tickets), booking
  time and status (confirmed or cancelled).
- Only the booking owner can cancel, only before the event starts, and never twice.

## 8. API reference

All routes except register and login need `Authorization: Bearer <token>`.

| Method | Route | Who | Body / query |
|--------|-------|-----|--------------|
| POST | `/api/auth/register` | anyone | `{ name, email, password }` |
| POST | `/api/auth/login` | anyone | `{ email, password }` |
| GET | `/api/events` | logged in | upcoming events |
| GET | `/api/events/search` | logged in | `name, venue, category, from, to, minPrice, maxPrice` |
| POST | `/api/events` | admin | `{ code, name, venue, category, startsAt, price, seatsAvailable }` |
| PUT | `/api/events/:id` | admin | any of the event fields |
| DELETE | `/api/events/:id` | admin | none |
| POST | `/api/events/:id/add-seats` | admin | `{ seats }` |
| POST | `/api/events/:id/book` | logged in | `{ tickets }` |
| GET | `/api/bookings/me` | logged in | none |
| POST | `/api/bookings/:id/cancel` | booking owner | none |

## 9. Running the tests

```
cd backend
npm test
```

This runs 23 tests with a coverage report. The latest output is in `TEST_REPORT.txt`.

## 10. Troubleshooting

| Problem | Fix |
|---------|-----|
| `Cannot find module 'better-sqlite3'` | Run `npm install` inside `backend` |
| `npm install` fails with node-gyp or Visual Studio errors | Run `npm install better-sqlite3@latest`, or switch to Node 22 LTS |
| No "Manage events" tab | You are not an admin. See section 4 |
| Frontend shows "Request failed" or network errors | Make sure the backend is running on port 3000 |
| "Please log in first" | Token expired (8 hours). Log out and log in again |
| Port already in use | Set a different `PORT` for the backend |

