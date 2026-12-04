# LUMIÈRE

A seat-level cinema reservation system. Customers browse films, pick a screening, select seats, and hold them for fifteen minutes before confirming. When a showtime begins, confirmed ticket holders unlock a video screening page. Staff manage films and showtimes from an admin console.

## Stack

- React 18 with Vite
- Node.js with TypeScript (Express)
- MySQL (tested on MariaDB 10.4 bundled with XAMPP)
- WebSocket (ws) for seat update signals

## Features

- Row-level seat locking using SELECT ... FOR UPDATE inside transactions
- Fifteen-minute seat holds with background sweep and lazy expiry check
- WebSocket broadcasts only a seat-updated signal; clients refetch full state
- Admin console for adding films and scheduling showtimes
- Password reveal via SVG eye icon on admin login
- Showtime-gated video player with stream fallback and unmute handling
- Responsive layout for mobile, tablet, and desktop
- Single amethyst dark theme with no light/dark toggle

## Requirements

- Node.js 18 or newer
- MySQL 8 or MariaDB 10.4 or newer
- A browser with HTML5 video support

## Project structure
cinema-booking/
├── server/
│ ├── package.json
│ ├── tsconfig.json
│ ├── .env.example
│ ├── sql/
│ │ └── schema.sql
│ └── src/
│ ├── index.ts
│ ├── db.ts
│ ├── ws.ts
│ ├── sweeper.ts
│ ├── seeder.ts
│ ├── types.ts
│ └── routes/
│ ├── movies.ts
│ ├── showtimes.ts
│ ├── reservations.ts
│ └── admin.ts
└── client/
├── package.json
├── vite.config.ts
├── tsconfig.json
├── index.html
└── src/
├── main.tsx
├── App.tsx
├── api.ts
├── ws.ts
├── types.ts
├── icons.tsx
├── styles.css
└── components/
├── Header.tsx
├── MovieList.tsx
├── ShowtimeList.tsx
├── SeatMap.tsx
├── AdminPanel.tsx
└── WatchPage.tsx


## Database setup

The schema creates the database, tables, sample films, two auditoriums, seats for both auditoriums, and ten showtimes relative to the current time.

Using XAMPP on Windows:
C:\xampp\mysql\bin\mysql.exe -u root < C:\xampp\htdocs\cinema-booking\server\sql\schema.sql

Verify:
C:\xampp\mysql\bin\mysql.exe -u root -e "USE cinema; SELECT COUNT() FROM movies; SELECT COUNT() FROM seats;"


Expected counts: 4 movies, 156 seats.

## Environment

Create `server/.env` from `server/.env.example`:

PORT=4000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=cinema
HOLD_MINUTES=15
ADMIN_KEY=lumiere-admin-2024


The default XAMPP MySQL user is `root` with an empty password. Adjust `DB_PASSWORD` if you set one.

## Run the backend
cd server
npm install
npm run dev


Expected output:
Cinema API listening on :4000


Health check:
curl http://localhost:4000/api/health


## Run the frontend

In a second terminal:

## Run the frontend

In a second terminal:
cd client
npm install
npm run dev


Open http://localhost:5173.

## Admin console

Navigate to http://localhost:5173/#/admin. The default admin key is `lumiere-admin-2024`. Change it in `server/.env` before deploying.

From the console you can:

- Add a film with title, synopsis, poster URL, genre, runtime, rating, and language
- Schedule a showtime by choosing a film, auditorium, start time, and base price

Changes appear immediately on the customer side.

## Booking flow

1. Choose a film from the home page
2. Pick an upcoming showtime
3. Select available seats on the seat map
4. Enter a name and email
5. Click Hold Seats to lock the selection for fifteen minutes
6. Click Confirm Reservation to finalize
7. Click Enter Screening Room to open the watch page

The watch page shows a countdown until the showtime starts, then unlocks a video player for the film runtime.

## How seat locking works

- Holding a seat opens a transaction and locks the reservation rows for the requested seats with SELECT ... FOR UPDATE
- A held reservation stores its expiry in held_until
- A background sweeper marks expired holds as expired every thirty seconds
- Every showtime detail request also runs a lazy expiry check before reading state
- On change, the server broadcasts a signal containing only the showtime ID
- Each connected client debounces the signal and refetches full seat state

No state is pushed over the socket except the signal, so the client cannot drift from the database.

## Admin API

All admin endpoints require the header `x-admin-key`.

| Method | Path | Purpose |
|---|---|---|
| GET | /api/admin/movies | List all films |
| POST | /api/admin/movies | Add a film |
| GET | /api/admin/auditoriums | List auditoriums |
| POST | /api/admin/showtimes | Schedule a showtime |

## Customer API

| Method | Path | Purpose |
|---|---|---|
| GET | /api/movies | List films |
| GET | /api/movies/:id | Fetch a film |
| GET | /api/showtimes/movie/:movieId | List upcoming showtimes for a film |
| GET | /api/showtimes/:id | Seat state for a showtime |
| GET | /api/showtimes/:id/watch?token=... | Playback info gated by showtime and ticket |
| POST | /api/reservations/hold | Hold seats |
| POST | /api/reservations/confirm | Confirm a hold |

## Sample stream sources

The watch page uses public MP4 samples from `storage.googleapis.com/gtv-videos-bucket`. Replace the `DEMO_STREAMS` array in `server/src/routes/showtimes.ts` with your own stream URLs for production, or host MP4 files under `client/public/videos/` and point the array at `/videos/<file>.mp4`.

## Notes

- The daily seeder adds one film from a fixed pool if its title is not already present. It runs at startup and once per calendar day.
- The client stores the hold token in localStorage under the key `lumiere_ticket_<showtimeId>` so the watch page can verify ownership.
- Timezone handling assumes the MySQL server and the Node process run in the same timezone. If you deploy across timezones, switch `timezone` in `server/src/db.ts` to `Z` and replace `NOW()` with `UTC_TIMESTAMP()` throughout the routes.

## License

MIT

.gitignore (root)
node_modules/
dist/
build/
.env
.env.local
*.log
npm-debug.log*
.DS_Store
Thumbs.db
.vscode/
.idea/
coverage/