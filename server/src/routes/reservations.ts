import { Router } from 'express';
import { pool } from '../db';
import { v4 as uuid } from 'uuid';
import { broadcastSeatUpdate } from '../ws';

const router = Router();
const HOLD_MINUTES = Number(process.env.HOLD_MINUTES || 15);

/**
 * POST /api/reservations/hold
 * Body: { showtimeId, seatIds: number[], userName, userEmail }
 * Row-level lock via SELECT ... FOR UPDATE inside a transaction.
 */
router.post('/hold', async (req, res) => {
  const { showtimeId, seatIds, userName, userEmail } = req.body as {
    showtimeId: number;
    seatIds: number[];
    userName: string;
    userEmail: string;
  };

  if (!showtimeId || !Array.isArray(seatIds) || seatIds.length === 0) {
    return res.status(400).json({ error: 'showtimeId and non-empty seatIds required' });
  }
  if (!userName || !userEmail) {
    return res.status(400).json({ error: 'userName and userEmail required' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Verify showtime exists and is future.
    const [stRows] = await conn.query<any[]>(
      `SELECT id FROM showtimes WHERE id = ? AND starts_at >= NOW() FOR UPDATE`,
      [showtimeId]
    );
    if (stRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: 'Showtime not found or already started' });
    }

    // Lock the reservation rows for these seats on this showtime (prevents new insert races).
    const [existing] = await conn.query<any[]>(
      `SELECT id, seat_id, status, held_until FROM reservations
       WHERE showtime_id = ? AND seat_id IN (?) FOR UPDATE`,
      [showtimeId, seatIds]
    );

    for (const row of existing) {
      const stillHeld =
        row.status === 'held' && new Date(row.held_until).getTime() > Date.now();
      if (row.status === 'confirmed' || stillHeld) {
        await conn.rollback();
        return res.status(409).json({ error: 'Seat already occupied', seatId: row.seat_id });
      }
      // Expire stale holds so the unique slot frees up (if constraint exists).
      if (row.status === 'held' && new Date(row.held_until).getTime() <= Date.now()) {
        await conn.query(`UPDATE reservations SET status='expired' WHERE id = ?`, [row.id]);
      }
    }

    // Lock the seat rows themselves for strict safety.
    await conn.query(`SELECT id FROM seats WHERE id IN (?) FOR UPDATE`, [seatIds]);

    const holdToken = uuid();
    const heldUntil = new Date(Date.now() + HOLD_MINUTES * 60_000);
    // Insert as a new reservation row (previous expired rows remain for history).
    const values = seatIds.map((seatId) => [
      showtimeId, seatId, userName, userEmail, 'held', holdToken, heldUntil,
    ]);
    await conn.query(
      `INSERT INTO reservations (showtime_id, seat_id, user_name, user_email, status, hold_token, held_until)
       VALUES ?`,
      [values]
    );

    // Re-verify no duplicate active rows snuck in (defensive; the FOR UPDATE on reservations handles it).
    const [dupes] = await conn.query<any[]>(
      `SELECT seat_id, COUNT(*) c FROM reservations
       WHERE showtime_id = ? AND seat_id IN (?) AND status IN ('held','confirmed')
       GROUP BY seat_id HAVING c > 1`,
      [showtimeId, seatIds]
    );
    if (dupes.length > 0) {
      await conn.rollback();
      return res.status(409).json({ error: 'Seat already occupied' });
    }

    await conn.commit();
    broadcastSeatUpdate(showtimeId);
    res.json({ holdToken, heldUntil: heldUntil.toISOString(), holdMinutes: HOLD_MINUTES });
  } catch (e: any) {
    await conn.rollback();
    console.error(e);
    res.status(500).json({ error: 'Failed to hold seats' });
  } finally {
    conn.release();
  }
});

/**
 * POST /api/reservations/confirm
 * Body: { holdToken }
 * Extends hold -> confirmed. Re-validates hold still active.
 */
router.post('/confirm', async (req, res) => {
  const { holdToken } = req.body as { holdToken: string };
  if (!holdToken) return res.status(400).json({ error: 'holdToken required' });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.query<any[]>(
      `SELECT id, showtime_id, status, held_until FROM reservations
       WHERE hold_token = ? FOR UPDATE`,
      [holdToken]
    );
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: 'Hold not found' });
    }
    for (const r of rows) {
      if (r.status !== 'held') {
        await conn.rollback();
        return res.status(409).json({ error: 'Hold no longer active' });
      }
      if (new Date(r.held_until).getTime() <= Date.now()) {
        await conn.query(`UPDATE reservations SET status='expired' WHERE id = ?`, [r.id]);
        await conn.rollback();
        return res.status(410).json({ error: 'Hold expired' });
      }
    }

    await conn.query(
      `UPDATE reservations SET status='confirmed', held_until = DATE_ADD(NOW(), INTERVAL 1 YEAR)
       WHERE hold_token = ?`,
      [holdToken]
    );

    await conn.commit();
    const showtimeId = rows[0].showtime_id;
    broadcastSeatUpdate(showtimeId);
    res.json({ ok: true, reservationIds: rows.map((r) => r.id) });
  } catch (e) {
    await conn.rollback();
    console.error(e);
    res.status(500).json({ error: 'Failed to confirm reservation' });
  } finally {
    conn.release();
  }
});

export default router;