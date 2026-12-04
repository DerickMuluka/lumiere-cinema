import type { Movie, Showtime, ShowtimeDetail } from './types';

const API = '/api';

export async function fetchMovies(): Promise<Movie[]> {
  const r = await fetch(`${API}/movies`);
  if (!r.ok) throw new Error('Failed to load movies');
  return r.json();
}

export async function fetchShowtimesForMovie(movieId: number): Promise<Showtime[]> {
  const r = await fetch(`${API}/showtimes/movie/${movieId}`);
  if (!r.ok) throw new Error('Failed to load showtimes');
  return r.json();
}

export async function fetchShowtimeDetail(showtimeId: number): Promise<ShowtimeDetail> {
  const r = await fetch(`${API}/showtimes/${showtimeId}`);
  if (!r.ok) throw new Error('Failed to load showtime');
  return r.json();
}

export async function holdSeats(
  showtimeId: number,
  seatIds: number[],
  userName: string,
  userEmail: string
): Promise<{ holdToken: string; heldUntil: string; holdMinutes: number }> {
  const r = await fetch(`${API}/reservations/hold`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ showtimeId, seatIds, userName, userEmail }),
  });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(j.error || 'Failed to hold seats');
  }
  return r.json();
}

export async function confirmHold(
  holdToken: string
): Promise<{ ok: boolean; reservationIds: number[] }> {
  const r = await fetch(`${API}/reservations/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ holdToken }),
  });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(j.error || 'Failed to confirm');
  }
  return r.json();
}