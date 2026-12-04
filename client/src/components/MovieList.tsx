import { useEffect, useState } from 'react';
import { fetchMovies } from '../api';
import type { Movie } from '../types';
import { SparkleIcon, ClockIcon } from '../icons';

export default function MovieList({ onSelect }: { onSelect: (m: Movie) => void }) {
  const [movies, setMovies] = useState<Movie[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchMovies().then(setMovies).catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="error-banner">{error}</div>;
  if (!movies) return <div className="loading-screen">Loading film library…</div>;

  return (
    <div>
      <div className="step-tag"><SparkleIcon /> Now Screening</div>
      <h1 className="section-title">Choose your <br />evening’s story</h1>
      <p className="section-sub">
        Four handpicked films. Each seat reserves for fifteen minutes — enough time to fall in love with a story.
      </p>

      <div className="movie-grid">
        {movies.map((m) => (
          <article key={m.id} className="movie-card" onClick={() => onSelect(m)}>
            <div className="poster">
              <span className="poster-badge">{m.rating}</span>
              <img src={m.poster_url} alt={m.title} loading="lazy" />
            </div>
            <div className="movie-info">
              <h3 className="movie-title">{m.title}</h3>
              <div className="movie-meta">
                {m.genre} · {m.language} · <ClockIcon style={{ verticalAlign: '-2px', marginRight: 2 }} />
                {m.runtime_min}m
              </div>
              <p className="movie-synopsis">{m.synopsis}</p>
              <button className="select-btn" onClick={(e) => { e.stopPropagation(); onSelect(m); }}>
                Reserve Seats
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}