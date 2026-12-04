import { pool } from './db';

const POOL_OF_FILMS = [
  { title: 'Neon Monsoon', synopsis: 'A hacker rides out the storm of the century inside a Mumbai arcade.', poster_url: 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=800&q=80', genre: 'Cyberpunk', runtime_min: 118, rating: 'R', language: 'Hindi' },
  { title: 'The Glass Orchard', synopsis: 'A botanist grows fruit that remembers the future.', poster_url: 'https://images.unsplash.com/photo-1518495973542-4542c06a5843?w=800&q=80', genre: 'Mystery', runtime_min: 102, rating: 'PG', language: 'French' },
  { title: 'Meridian 88', synopsis: 'Two rival lighthouse keepers battle storms and silence across a canal.', poster_url: 'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=800&q=80', genre: 'Drama', runtime_min: 95, rating: 'PG-13', language: 'English' },
  { title: 'Velvet Static', synopsis: 'A jazz club on the moon hosts the last broadcast of a dying signal.', poster_url: 'https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?w=800&q=80', genre: 'Music / Sci-Fi', runtime_min: 110, rating: 'PG-13', language: 'English' },
  { title: 'Copper Rain', synopsis: 'A sculptor in a drought-stricken village chases the shape of water.', poster_url: 'https://images.unsplash.com/photo-1505142468610-359e7d316be0?w=800&q=80', genre: 'Art House', runtime_min: 88, rating: 'R', language: 'Italian' },
  { title: 'Silent Tide', synopsis: 'A mute surfer teaches a deaf child to read the language of waves.', poster_url: 'https://images.unsplash.com/photo-1502680390469-be75c86b636f?w=800&q=80', genre: 'Drama', runtime_min: 94, rating: 'PG', language: 'Portuguese' },
  { title: 'Echoes of Ash', synopsis: 'A firefighter returns to the town he saved — and finds it wants revenge.', poster_url: 'https://images.unsplash.com/photo-1478760329108-5c3ed9d495a0?w=800&q=80', genre: 'Thriller', runtime_min: 121, rating: 'R', language: 'English' },
  { title: 'Paper Cranes at Dawn', synopsis: 'A grandmother folds one thousand cranes to undo a single mistake.', poster_url: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=800&q=80', genre: 'Animation', runtime_min: 76, rating: 'G', language: 'Japanese' },
];

/**
 * Adds one new film per day IF it is not already in the movies table.
 * Dedup is by title — no `created_at` column required.
 */
export async function seedDaily() {
  try {
    const [existingTitles] = await pool.query<any[]>(`SELECT title FROM movies`);
    const titles = new Set(existingTitles.map((r: any) => r.title));
    const candidates = POOL_OF_FILMS.filter((f) => !titles.has(f.title));
    if (candidates.length === 0) {
      console.log('[seeder] all pool films already inserted — nothing to add');
      return;
    }

    // Deterministic-ish pick: use today's day-of-month to spread films out
    const dayOfMonth = new Date().getDate();
    const pick = candidates[dayOfMonth % candidates.length];

    const [result]: any = await pool.query(
      `INSERT INTO movies (title, synopsis, poster_url, genre, runtime_min, rating, language)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [pick.title, pick.synopsis, pick.poster_url, pick.genre, pick.runtime_min, pick.rating, pick.language]
    );
    const movieId = result.insertId;

    // Two future showtimes (today +3h, tomorrow +2h) so it appears immediately
    await pool.query(
      `INSERT INTO showtimes (movie_id, auditorium_id, starts_at, base_price) VALUES
       (?, 1, DATE_ADD(NOW(), INTERVAL 3 HOUR), 15.00),
       (?, 2, DATE_ADD(NOW(), INTERVAL 1 DAY), 13.50)`,
      [movieId, movieId]
    );

    console.log(`[seeder] added "${pick.title}" (movie id ${movieId}) with 2 showtimes`);
  } catch (e) {
    console.error('[seeder] failed', e);
  }
}

/** Runs once at startup, then once per new calendar day. */
export function startSeeder() {
  let lastRunDay = '';
  const tick = () => {
    const today = new Date().toDateString();
    if (today !== lastRunDay) {
      lastRunDay = today;
      seedDaily();
    }
  };
  tick();
  setInterval(tick, 60 * 60 * 1000); // re-check hourly
}