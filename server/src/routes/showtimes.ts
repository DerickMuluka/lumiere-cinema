import { Router } from 'express';
import { pool } from '../db';

const router = Router();

/**
 * Verified public MP4 sample URLs (CORS-enabled, no auth required).
 * Using storage.googleapis.com (NOT commondatastorage.googleapis.com).
 */
const DEMO_STREAMS = [
  'https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
  'https://storage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
  'https://storage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
  'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
  'https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/720/Big_Buck_Bunny_720_10s_1MB.mp4',
];

/** Parse MySQL DATETIME string ("YYYY-MM-DD HH:MM:SS") as local time (matches timezone:'local'). */
function parseLocalDateTime(s: string): Date {
  const [datePart, timePart = '00:00:00'] = s.split(' ');
  const [y, mo, d] = datePart.split('-').map(Number);
  const [h, mi, se = 0] = timePart.split(':').map(Number);
  return new Date(y, mo - 1, d, h, mi, se);
}

router.get('/movie/:movieId', async (req, res) => {
  const [rows] = await pool.query<any[]>(
    `SELECT s.id, s.starts_at, s.base_price, s.auditorium_id, a.name AS auditorium_name
     FROM showtimes s
     JOIN auditoriums a ON a.id = s.auditorium_id
     WHERE s.movie_id = ? AND s.starts_at >= NOW()
     ORDER BY s.starts_at`,
    [req.params.movieId]
  );
  res.json(rows);
});

router.get('/:id', async (req, res) => {
  const showtimeId = Number(req.params.id);

  const [expiredRows] = await pool.query<any[]>(
    `SELECT DISTINCT showtime_id FROM reservations
     WHERE status='held' AND held_until < NOW() AND showtime_id = ?`,
    [showtimeId]
  );
  if (expiredRows.length > 0) {
    await pool.query(
      `UPDATE reservations SET status='expired'
       WHERE status='held' AND held_until < NOW() AND showtime_id = ?`,
      [showtimeId]
    );
  }

  const [showtimeRows] = await pool.query<any[]>(
    `SELECT s.id, s.starts_at, s.base_price, s.auditorium_id, a.name AS auditorium_name,
            a.rows_count, a.cols_count, m.title AS movie_title, m.id AS movie_id
     FROM showtimes s
     JOIN auditoriums a ON a.id = s.auditorium_id
     JOIN movies m ON m.id = s.movie_id
     WHERE s.id = ?`,
    [showtimeId]
  );
  if (showtimeRows.length === 0) return res.status(404).json({ error: 'Showtime not found' });
  const showtime = showtimeRows[0];

  const [seats] = await pool.query<any[]>(
    `SELECT se.id, se.row_label, se.col_num, se.seat_type
     FROM seats se WHERE se.auditorium_id = ? ORDER BY se.row_label, se.col_num`,
    [showtime.auditorium_id]
  );

  const [reservations] = await pool.query<any[]>(
    `SELECT seat_id, status, held_until FROM reservations
     WHERE showtime_id = ? AND status IN ('held','confirmed')`,
    [showtimeId]
  );

  const occupied = new Map<number, { status: string; held_until?: string }>();
  for (const r of reservations) {
    occupied.set(r.seat_id, { status: r.status, held_until: r.held_until });
  }

  const seatStates = seats.map((s) => {
    const occ = occupied.get(s.id);
    return {
      ...s,
      state: occ ? (occ.status === 'confirmed' ? 'booked' : 'held') : 'available',
      held_until: occ?.held_until ?? null,
    };
  });

  res.json({ showtime, seats: seatStates });
});

/**
 * GET /api/showtimes/:id/watch?token=xxx
 * Returns 403 with waitSeconds if too early, 410 if ended, 200 with stream if active.
 */
router.get('/:id/watch', async (req, res) => {
  const showtimeId = Number(req.params.id);
  const holdToken = String(req.query.token || '');

  if (!holdToken) {
    return res.status(400).json({ error: 'Missing ticket token' });
  }

  const [rows] = await pool.query<any[]>(
    `SELECT s.id, s.starts_at, s.base_price, m.title AS movie_title, m.runtime_min
     FROM showtimes s JOIN movies m ON m.id = s.movie_id
     WHERE s.id = ?`,
    [showtimeId]
  );
  if (rows.length === 0) return res.status(404).json({ error: 'Showtime not found' });
  const st = rows[0];

  // Ownership check
  const [tickets] = await pool.query<any[]>(
    `SELECT id FROM reservations WHERE showtime_id = ? AND hold_token = ? AND status = 'confirmed'`,
    [showtimeId, holdToken]
  );
  if (tickets.length === 0) {
    return res.status(403).json({ error: 'No confirmed ticket for this showtime' });
  }

  const startDate = parseLocalDateTime(st.starts_at);
  const endDate = new Date(startDate.getTime() + st.runtime_min * 60_000);
  const now = Date.now();

  if (now < startDate.getTime()) {
    return res.status(403).json({
      error: 'Screening has not started yet',
      unlockAt: startDate.toISOString(),
      waitSeconds: Math.ceil((startDate.getTime() - now) / 1000),
      movieTitle: st.movie_title,
    });
  }
  if (now > endDate.getTime()) {
    return res.status(410).json({ error: 'Screening has ended', endsAt: endDate.toISOString() });
  }

  // Deterministic pick per showtime
  const streamUrl = DEMO_STREAMS[showtimeId % DEMO_STREAMS.length];

  res.json({
    movieTitle: st.movie_title,
    startsAt: startDate.toISOString(),
    endsAt: endDate.toISOString(),
    streamUrl,
  });
});

export default router;