import { useState, useEffect } from 'react';
import Header from './components/Header';
import MovieList from './components/MovieList';
import ShowtimeList from './components/ShowtimeList';
import SeatMap from './components/SeatMap';
import AdminPanel from './components/AdminPanel';
import WatchPage from './components/WatchPage';
import type { Movie, Showtime } from './types';

type View = 'movies' | 'showtimes' | 'seats' | 'admin' | 'watch';

export default function App() {
  const [view, setView] = useState<View>('movies');
  const [movie, setMovie] = useState<Movie | null>(null);
  const [showtime, setShowtime] = useState<Showtime | null>(null);
  const [watchShowtimeId, setWatchShowtimeId] = useState<number | null>(null);

  useEffect(() => {
    const handleHash = () => {
      const h = window.location.hash.replace(/^#\/?/, '');
      if (h === 'admin') {
        setView('admin');
      } else if (h.startsWith('watch/')) {
        const id = Number(h.split('/')[1]);
        if (!Number.isNaN(id)) {
          setWatchShowtimeId(id);
          setView('watch');
        }
      } else {
        setView('movies');
      }
    };
    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  // Reset nested state when leaving their section
  useEffect(() => {
    if (view === 'movies') {
      setMovie(null);
      setShowtime(null);
    }
    if (view === 'showtimes') setShowtime(null);
  }, [view]);

  return (
    <div className="app">
      <Header />
      <nav
        style={{
          padding: '10px clamp(16px,4vw,48px)',
          fontSize: 12,
          letterSpacing: 2,
          textTransform: 'uppercase',
          display: 'flex',
          gap: 24,
          borderBottom: '1px solid var(--panel-border)',
        }}
      >
        <a
          href="#/"
          style={{ color: view === 'movies' || view === 'showtimes' || view === 'seats' ? 'var(--accent)' : 'var(--muted)', textDecoration: 'none' }}
        >
          Films
        </a>
        <a
          href="#/admin"
          style={{ color: view === 'admin' ? 'var(--accent)' : 'var(--muted)', textDecoration: 'none' }}
        >
          Admin
        </a>
      </nav>
      <main className="main">
        {view === 'admin' && <AdminPanel />}
        {view === 'watch' && watchShowtimeId !== null && <WatchPage showtimeId={watchShowtimeId} />}
        {view === 'movies' && (
          <MovieList
            onSelect={(mv) => {
              setMovie(mv);
              setView('showtimes');
            }}
          />
        )}
        {view === 'showtimes' && movie && (
          <ShowtimeList
            movie={movie}
            onBack={() => setView('movies')}
            onSelectShowtime={(sh) => {
              setShowtime(sh);
              setView('seats');
            }}
          />
        )}
        {view === 'seats' && showtime && (
          <SeatMap
            showtimeId={showtime.id}
            onBack={() => setView('showtimes')}
          />
        )}
      </main>
      <footer className="footer">LUMIÈRE · CINEMA RÉSERVE</footer>
    </div>
  );
}