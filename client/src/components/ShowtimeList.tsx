import { useEffect, useState } from 'react';
import { fetchShowtimesForMovie } from '../api';
import type { Movie, Showtime } from '../types';
import { ClockIcon } from '../icons';

interface Props {
  movie: Movie;
  onBack: () => void;
  onSelectShowtime: (s: Showtime) => void;
}

function formatTime(iso: string) {
  const d = new Date(iso.replace(' ', 'T')); // local time, no Z
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
function formatDay(iso: string) {
  const d = new Date(iso.replace(' ', 'T'));
  const today = new Date();
  const tomorrow = new Date(); tomorrow.setDate(today.getDate() + 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

export default function ShowtimeList({ movie, onBack, onSelectShowtime }: Props) {
  const [showtimes, setShowtimes] = useState<Showtime[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setShowtimes(null);
    fetchShowtimesForMovie(movie.id).then(setShowtimes).catch((e) => setError(e.message));
  }, [movie.id]);

  return (
    <div>
      <button className="ghost-btn" style={{ width: 'auto', padding: '8px 16px', marginBottom: 20 }} onClick={onBack}>
        ← Back to Films
      </button>
      <div className="step-tag"><ClockIcon /> Showtimes</div>
      <h1 className="section-title">{movie.title}</h1>
      <p className="section-sub">Select a screening. The room and its seats await.</p>

      {error && <div className="error-banner">{error}</div>}
      {!showtimes && <div className="loading-screen">Fetching screenings…</div>}

      {showtimes && showtimes.length === 0 && (
        <div className="error-banner">No upcoming showtimes for this film.</div>
      )}

      {showtimes && (
        <div className="showtime-strip">
          {showtimes.map((s) => (
            <button key={s.id} className="chip" onClick={() => onSelectShowtime(s)}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                <strong style={{ fontSize: 14 }}>{formatTime(s.starts_at)}</strong>
                <small>{formatDay(s.starts_at)} · {s.auditorium_name} · ${Number(s.base_price).toFixed(2)}</small>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}