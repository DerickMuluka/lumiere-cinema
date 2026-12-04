import { Router } from 'express';
import { pool } from '../db';

const router = Router();

const ADMIN_KEY = process.env.ADMIN_KEY || 'lumiere-admin-2024';

function requireAdmin(req: any, res: any, next: any) {
  const key = req.headers['x-admin-key'];
  if (key !== ADMIN_KEY) {
    return res.status(401).json({ error: 'Unauthorized — missing or invalid admin key' });
  }
  next();
}

router.post('/movies', requireAdmin, async (req, res) => {
  const { title, synopsis, poster_url, genre, runtime_min, rating, language } = req.body;
  if (!title || !synopsis || !poster_url || !genre || !runtime_min || !rating || !language) {
    return res.status(400).json({ error: 'All movie fields are required' });
  }
  const [result]: any = await pool.query(
    `INSERT INTO movies (title, synopsis, poster_url, genre, runtime_min, rating, language)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [title, synopsis, poster_url, genre, runtime_min, rating, language]
  );
  res.json({ id: result.insertId });
});

router.post('/showtimes', requireAdmin, async (req, res) => {
  const { movie_id, auditorium_id, starts_at, base_price } = req.body;
  if (!movie_id || !auditorium_id || !starts_at || !base_price) {
    return res.status(400).json({ error: 'All showtime fields are required' });
  }
  const [result]: any = await pool.query(
    `INSERT INTO showtimes (movie_id, auditorium_id, starts_at, base_price)
     VALUES (?, ?, ?, ?)`,
    [movie_id, auditorium_id, starts_at, base_price]
  );
  res.json({ id: result.insertId });
});

router.get('/movies', requireAdmin, async (_req, res) => {
  const [rows] = await pool.query(`SELECT * FROM movies ORDER BY id DESC`);
  res.json(rows);
});

router.get('/auditoriums', requireAdmin, async (_req, res) => {
  const [rows] = await pool.query(`SELECT * FROM auditoriums ORDER BY id`);
  res.json(rows);
});

export default router;