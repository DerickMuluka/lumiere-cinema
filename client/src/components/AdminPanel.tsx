import { useState } from 'react';
import { EyeIcon, EyeOffIcon, LockIcon } from '../icons';

const ADMIN_KEY_STORAGE = 'lumiere_admin_key';

export default function AdminPanel() {
  const [key, setKey] = useState(localStorage.getItem(ADMIN_KEY_STORAGE) || '');
  const [showKey, setShowKey] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [movies, setMovies] = useState<any[]>([]);
  const [auds, setAuds] = useState<any[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [m, setM] = useState({
    title: '', synopsis: '', poster_url: '', genre: '',
    runtime_min: 100, rating: 'PG-13', language: 'English',
  });

  const [s, setS] = useState({
    movie_id: '', auditorium_id: '', starts_at: '', base_price: 14,
  });

  async function tryAuth() {
    setErr(null);
    try {
      const r = await fetch('/api/admin/movies', { headers: { 'x-admin-key': key } });
      if (r.status === 401) throw new Error('Invalid admin key');
      if (!r.ok) throw new Error(`Server error (${r.status})`);
      const data = await r.json();
      setMovies(data);
      localStorage.setItem(ADMIN_KEY_STORAGE, key);
      setAuthed(true);
      const ar = await fetch('/api/admin/auditoriums', { headers: { 'x-admin-key': key } });
      if (ar.ok) setAuds(await ar.json());
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function refreshMovies() {
    const r = await fetch('/api/admin/movies', { headers: { 'x-admin-key': key } });
    if (r.ok) setMovies(await r.json());
  }

  async function addMovie() {
    setErr(null); setMsg(null);
    const r = await fetch('/api/admin/movies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-key': key },
      body: JSON.stringify(m),
    });
    if (!r.ok) { const j = await r.json().catch(() => ({})); return setErr(j.error || 'Failed'); }
    setMsg(`Movie "${m.title}" added`);
    setM({ title: '', synopsis: '', poster_url: '', genre: '', runtime_min: 100, rating: 'PG-13', language: 'English' });
    refreshMovies();
  }

  async function addShowtime() {
    setErr(null); setMsg(null);
    if (!s.movie_id || !s.auditorium_id || !s.starts_at) {
      return setErr('Movie, auditorium and start time are required');
    }
    const r = await fetch('/api/admin/showtimes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-key': key },
      body: JSON.stringify({
        movie_id: Number(s.movie_id),
        auditorium_id: Number(s.auditorium_id),
        starts_at: s.starts_at.replace('T', ' ') + ':00',
        base_price: Number(s.base_price),
      }),
    });
    if (!r.ok) { const j = await r.json().catch(() => ({})); return setErr(j.error || 'Failed'); }
    setMsg('Showtime scheduled');
    setS({ movie_id: '', auditorium_id: '', starts_at: '', base_price: 14 });
  }

  // ─────────────────────────────────────────────────────────────────
  // Login gate — with SVG show/hide password toggle
  // ─────────────────────────────────────────────────────────────────
  if (!authed) {
    return (
      <div style={{ maxWidth: 420, margin: '60px auto' }}>
        <div className="step-tag"><LockIcon width={14} height={14} /> Admin Access</div>
        <h1 className="section-title">Staff Login</h1>
        <p className="section-sub">Enter your admin key to manage films and showtimes.</p>
        {err && <div className="error-banner">{err}</div>}
        <div className="input-group">
          <label>Admin Key</label>
          <div style={{ position: 'relative' }}>
            <input
              type={showKey ? 'text' : 'password'}
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="lumiere-admin-2024"
              style={{ paddingRight: 44 }}
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              aria-label={showKey ? 'Hide password' : 'Show password'}
              style={{
                position: 'absolute',
                right: 8,
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'transparent',
                border: 'none',
                color: 'var(--accent)',
                display: 'grid',
                placeItems: 'center',
                padding: 6,
                cursor: 'pointer',
              }}
            >
              {showKey ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </div>
        </div>
        <button className="primary-btn" onClick={tryAuth}>Unlock Admin</button>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────
  // Logged-in console
  // ─────────────────────────────────────────────────────────────────
  return (
    <div>
      <div className="step-tag">Admin Console</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <h1 className="section-title">Manage Cinema</h1>
        <button
          className="ghost-btn"
          style={{ width: 'auto', padding: '8px 16px' }}
          onClick={() => {
            localStorage.removeItem(ADMIN_KEY_STORAGE);
            setAuthed(false);
            setKey('');
          }}
        >
          Sign Out
        </button>
      </div>
      <p className="section-sub">Add films and schedule screenings. Changes appear instantly on the customer side.</p>

      {msg && <div className="success-banner">{msg}</div>}
      {err && <div className="error-banner">{err}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 24, marginTop: 20 }}>
        {/* Add Movie */}
        <div className="checkout-card" style={{ position: 'static' }}>
          <h3>Add Movie</h3>
          <div className="input-group"><label>Title</label>
            <input value={m.title} onChange={(e) => setM({ ...m, title: e.target.value })} /></div>
          <div className="input-group"><label>Synopsis</label>
            <input value={m.synopsis} onChange={(e) => setM({ ...m, synopsis: e.target.value })} /></div>
          <div className="input-group"><label>Poster URL</label>
            <input value={m.poster_url} onChange={(e) => setM({ ...m, poster_url: e.target.value })} placeholder="https://…" /></div>
          <div className="input-group"><label>Genre</label>
            <input value={m.genre} onChange={(e) => setM({ ...m, genre: e.target.value })} placeholder="Drama / Sci-Fi" /></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
            <div className="input-group"><label>Runtime</label>
              <input type="number" value={m.runtime_min} onChange={(e) => setM({ ...m, runtime_min: Number(e.target.value) })} /></div>
            <div className="input-group"><label>Rating</label>
              <input value={m.rating} onChange={(e) => setM({ ...m, rating: e.target.value })} /></div>
            <div className="input-group"><label>Language</label>
              <input value={m.language} onChange={(e) => setM({ ...m, language: e.target.value })} /></div>
          </div>
          <button className="primary-btn" onClick={addMovie}>Add Movie</button>
        </div>

        {/* Add Showtime */}
        <div className="checkout-card" style={{ position: 'static' }}>
          <h3>Schedule Showtime</h3>
          <div className="input-group"><label>Movie</label>
            <select
              value={s.movie_id}
              onChange={(e) => setS({ ...s, movie_id: e.target.value })}
              style={{ width: '100%', padding: '11px 14px', borderRadius: 10, background: 'rgba(11,7,16,0.5)', border: '1px solid var(--panel-border)', color: 'var(--text)' }}
            >
              <option value="">Select film…</option>
              {movies.map((mv) => <option key={mv.id} value={mv.id}>{mv.title}</option>)}
            </select>
          </div>
          <div className="input-group"><label>Auditorium</label>
            <select
              value={s.auditorium_id}
              onChange={(e) => setS({ ...s, auditorium_id: e.target.value })}
              style={{ width: '100%', padding: '11px 14px', borderRadius: 10, background: 'rgba(11,7,16,0.5)', border: '1px solid var(--panel-border)', color: 'var(--text)' }}
            >
              <option value="">Select room…</option>
              {auds.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div className="input-group"><label>Starts At</label>
            <input type="datetime-local" value={s.starts_at} onChange={(e) => setS({ ...s, starts_at: e.target.value })} /></div>
          <div className="input-group"><label>Base Price ($)</label>
            <input type="number" step="0.5" value={s.base_price} onChange={(e) => setS({ ...s, base_price: Number(e.target.value) })} /></div>
          <button className="primary-btn" onClick={addShowtime}>Schedule</button>
          <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 12 }}>
            Tip: schedule a showtime ~2 minutes from now to test the "Enter Screening Room" flow.
          </p>
        </div>
      </div>

      <h2 style={{ marginTop: 40, fontFamily: 'Cormorant Garamond', fontSize: 32 }}>Film Library ({movies.length})</h2>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 12 }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--panel-border)' }}>
              <th style={{ padding: 10 }}>ID</th>
              <th style={{ padding: 10 }}>Title</th>
              <th style={{ padding: 10 }}>Genre</th>
              <th style={{ padding: 10 }}>Runtime</th>
            </tr>
          </thead>
          <tbody>
            {movies.map((mv) => (
              <tr key={mv.id} style={{ borderBottom: '1px dashed rgba(168,130,255,0.1)' }}>
                <td style={{ padding: 10, color: 'var(--muted)' }}>{mv.id}</td>
                <td style={{ padding: 10 }}>{mv.title}</td>
                <td style={{ padding: 10, color: 'var(--muted)' }}>{mv.genre}</td>
                <td style={{ padding: 10, color: 'var(--muted)' }}>{mv.runtime_min}m</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}