import { pool } from './db';
import { broadcastSeatUpdate } from './ws';

/** Every 30s: mark expired holds, and notify clients for affected showtimes. */
export async function sweepExpiredHolds() {
  try {
    const [rows] = await pool.query<any[]>(
      `SELECT DISTINCT showtime_id FROM reservations
       WHERE status = 'held' AND held_until < NOW()`
    );
    if (rows.length === 0) return;

    await pool.query(
      `UPDATE reservations SET status = 'expired'
       WHERE status = 'held' AND held_until < NOW()`
    );

    for (const r of rows) broadcastSeatUpdate(r.showtime_id);
    console.log(`[sweeper] expired holds for showtimes: ${rows.map(r => r.showtime_id).join(',')}`);
  } catch (e) {
    console.error('[sweeper] error', e);
  }
}

export function startSweeper() {
  setInterval(sweepExpiredHolds, 30_000);
  sweepExpiredHolds();
}