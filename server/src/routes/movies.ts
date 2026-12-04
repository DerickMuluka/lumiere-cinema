import { Router } from 'express';
import { pool } from '../db';

const router = Router();

router.get('/', async (_req, res) => {
  const [rows] = await pool.query(`SELECT * FROM movies ORDER BY id`);
  res.json(rows);
});

router.get('/:id', async (req, res) => {
  const [rows] = await pool.query<any[]>(`SELECT * FROM movies WHERE id = ?`, [req.params.id]);
  if (rows.length === 0) return res.status(404).json({ error: 'Not found' });
  res.json(rows[0]);
});

export default router;