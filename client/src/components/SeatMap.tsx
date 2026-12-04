import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchShowtimeDetail, holdSeats, confirmHold } from '../api';
import { onSeatUpdate } from '../ws';
import type { ShowtimeDetail, Seat } from '../types';
import { LockIcon, CheckIcon, ClockIcon, UnlockIcon } from '../icons';

interface Props {
  showtimeId: number;
  onBack: () => void;
}

export default function SeatMap({ showtimeId, onBack }: Props) {
  const [detail, setDetail] = useState<ShowtimeDetail | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [holdToken, setHoldToken] = useState<string | null>(null);
  const [heldUntil, setHeldUntil] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const refetchTimer = useRef<number | null>(null);

  async function load() {
    try {
      const d = await fetchShowtimeDetail(showtimeId);
      setDetail(d);
      setSelected((prev) => {
        const available = new Set(
          d.seats.filter((s) => s.state === 'available').map((s) => s.id)
        );
        const next = new Set<number>();
        prev.forEach((id) => available.has(id) && next.add(id));
        return next;
      });
    } catch (e: any) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
    const unsub = onSeatUpdate((sid) => {
      if (sid !== showtimeId) return;
      // Debounce rapid refetches
      if (refetchTimer.current) window.clearTimeout(refetchTimer.current);
      refetchTimer.current = window.setTimeout(load, 150);
    });
    return () => {
      unsub();
      if (refetchTimer.current) window.clearTimeout(refetchTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showtimeId]);

  // Timer tick for hold countdown
  useEffect(() => {
    if (!heldUntil) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [heldUntil]);

  // If hold expires client-side, clear token (server will also mark expired via sweeper).
  useEffect(() => {
    if (heldUntil && now >= heldUntil && !confirmed) {
      setHoldToken(null);
      setHeldUntil(null);
      setError('Your 15-minute hold expired. Please select seats again.');
      load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, heldUntil, confirmed]);

  const seatPrice = useMemo(() => {
    const base = detail ? Number(detail.showtime.base_price) : 0;
    return base;
  }, [detail]);

  function toggleSeat(seat: Seat) {
    if (holdToken || confirmed) return;
    if (seat.state !== 'available') return;
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(seat.id) ? next.delete(seat.id) : next.add(seat.id);
      return next;
    });
  }

  async function handleHold() {
    if (!detail) return;
    if (selected.size === 0) return setError('Select at least one seat.');
    if (!name.trim() || !email.trim()) return setError('Name and email are required.');
    setBusy(true); setError(null);
    try {
      const res = await holdSeats(showtimeId, Array.from(selected), name.trim(), email.trim());
      setHoldToken(res.holdToken);
      setHeldUntil(Date.parse(res.heldUntil));
      setNow(Date.now());
      await load();
    } catch (e: any) {
      setError(e.message);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirm() {
    if (!holdToken) return;
    setBusy(true); setError(null);
    try {
      await confirmHold(holdToken);
      // ✅ 3b — Persist the ticket token so WatchPage can verify ownership later
      localStorage.setItem(`lumiere_ticket_${showtimeId}`, holdToken);
      setConfirmed(true);
      await load();
    } catch (e: any) {
      setError(e.message);
      setHoldToken(null); setHeldUntil(null);
      await load();
    } finally {
      setBusy(false);
    }
  }

  if (!detail) return <div className="loading-screen">Preparing your seat chart…</div>;

  const rowsMap = new Map<string, Seat[]>();
  for (const s of detail.seats) {
    if (!rowsMap.has(s.row_label)) rowsMap.set(s.row_label, []);
    rowsMap.get(s.row_label)!.push(s);
  }
  const rows = Array.from(rowsMap.entries()).sort(([a], [b]) => a.localeCompare(b));
  rows.forEach(([, arr]) => arr.sort((a, b) => a.col_num - b.col_num));

  const remaining = heldUntil ? Math.max(0, Math.floor((heldUntil - now) / 1000)) : 0;
  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');

  const startsAt = new Date(detail.showtime.starts_at.replace(' ', 'T'));
  const total = (selected.size * seatPrice).toFixed(2);

  return (
    <div>
      <button className="ghost-btn" style={{ width: 'auto', padding: '8px 16px', marginBottom: 20 }} onClick={onBack}>
        ← Change Showtime
      </button>
      <div className="step-tag"><LockIcon width={16} height={16} /> {detail.showtime.movie_title}</div>
      <h1 className="section-title">{detail.showtime.auditorium_name}</h1>
      <p className="section-sub">
        {startsAt.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })} ·{' '}
        {startsAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · Base ${seatPrice.toFixed(2)}
      </p>

      {error && <div className="error-banner">{error}</div>}
      {confirmed && (
        <div className="success-banner"><CheckIcon /> Your seats are confirmed. See you at the cinema!</div>
      )}

      <div className="booking-grid">
        <div>
          <div className="screen-curve">S C R E E N</div>

          <div className="seat-map">
            <div className="seat-grid">
              {rows.map(([label, seats]) => (
                <div className="row" key={label}>
                  <span className="row-label">{label}</span>
                  {seats.map((seat) => {
                    const isSelected = selected.has(seat.id);
                    const cls = ['seat'];
                    if (seat.state === 'available') cls.push('available');
                    if (seat.seat_type === 'premium') cls.push('premium');
                    if (seat.seat_type === 'recliner') cls.push('recliner');
                    if (isSelected) cls.push('selected');
                    if (seat.state === 'held') cls.push('held');
                    if (seat.state === 'booked') cls.push('booked');
                    const disabled =
                      seat.state !== 'available' || !!holdToken || confirmed;
                    return (
                      <button
                        key={seat.id}
                        className={cls.join(' ')}
                        disabled={disabled}
                        onClick={() => toggleSeat(seat)}
                        title={`${label}${seat.col_num} · ${seat.seat_type} · ${seat.state}`}
                      >
                        {seat.col_num}
                      </button>
                    );
                  })}
                  <span className="row-label">{label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="legend">
            <span className="legend-item"><span className="legend-swatch ls-available" /> Standard</span>
            <span className="legend-item"><span className="legend-swatch ls-premium" /> Premium</span>
            <span className="legend-item"><span className="legend-swatch ls-recliner" /> Recliner</span>
            <span className="legend-item"><span className="legend-swatch ls-selected" /> Selected</span>
            <span className="legend-item"><span className="legend-swatch ls-held" /> Held</span>
            <span className="legend-item"><span className="legend-swatch ls-booked" /> Booked</span>
          </div>
        </div>

        <aside className="checkout-card">
          {confirmed ? (
            /* ✅ 3d — Confirmation screen with "Enter Screening Room" */
            <div className="confirmed-hero">
              <div className="check-ring"><CheckIcon width={32} height={32} /></div>
              <h3>Reserved</h3>
              <p style={{ color: 'var(--muted)', fontSize: 13 }}>
                A confirmation has been sent to<br /><strong style={{ color: 'var(--text)' }}>{email}</strong>
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 20 }}>
                <button
                  className="primary-btn"
                  onClick={() => { window.location.hash = `#/watch/${showtimeId}`; }}
                >
                  🎬 Enter Screening Room
                </button>
                <button className="ghost-btn" onClick={onBack}>Book Another Showtime</button>
              </div>
            </div>
          ) : (
            <>
              <h3>Your Selection</h3>
              <div className="checkout-muted">
                {holdToken ? 'Hold active' : 'Choose seats to continue'}
              </div>

              {selected.size > 0 && (
                <>
                  <div className="selected-seats">
                    {Array.from(selected).sort((a, b) => a - b).map((id) => {
                      const seat = detail.seats.find((s) => s.id === id)!;
                      return <span key={id} className="seat-pill">{seat.row_label}{seat.col_num}</span>;
                    })}
                  </div>
                  <div className="summary-row">
                    <span className="label">{selected.size} seat{selected.size > 1 ? 's' : ''} × ${seatPrice.toFixed(2)}</span>
                    <span>${total}</span>
                  </div>
                  <div className="summary-row total">
                    <span>Total</span>
                    <span>${total}</span>
                  </div>
                </>
              )}

              {holdToken ? (
                <>
                  <div className="hold-timer">
                    <ClockIcon /> Seat hold expires in {mm}:{ss}
                  </div>
                  <button className="primary-btn" disabled={busy} onClick={handleConfirm}>
                    {busy ? 'Confirming…' : (<><UnlockIcon /> Confirm Reservation</>)}
                  </button>
                </>
              ) : (
                <>
                  <div className="input-group" style={{ marginTop: 18 }}>
                    <label>Full name</label>
                    <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Amélie Laurent" />
                  </div>
                  <div className="input-group">
                    <label>Email</label>
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
                  </div>
                  <button className="primary-btn" disabled={busy || selected.size === 0} onClick={handleHold}>
                    {busy ? 'Locking…' : (<><LockIcon /> Hold Seats · 15 min</>)}
                  </button>
                </>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}