import { useEffect, useRef, useState } from 'react';

interface Props { showtimeId: number; }

interface WatchInfo {
  movieTitle: string;
  startsAt: string;
  endsAt: string;
  streamUrl: string;
}

/** Known-good MP4s with audio tracks (all CORS-enabled). */
const FALLBACK_URLS = [
  'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
  'https://storage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
];

export default function WatchPage({ showtimeId }: Props) {
  const [info, setInfo] = useState<WatchInfo | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [wait, setWait] = useState<number | null>(null);
  const [showPlayer, setShowPlayer] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [currentSrc, setCurrentSrc] = useState<string | null>(null);
  const [fallbackIdx, setFallbackIdx] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [needsUnmute, setNeedsUnmute] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const token = localStorage.getItem(`lumiere_ticket_${showtimeId}`);

  async function load() {
    setErr(null);
    if (!token) {
      setErr('You have no confirmed ticket for this showtime. Please book first.');
      return;
    }
    try {
      const r = await fetch(`/api/showtimes/${showtimeId}/watch?token=${token}`);
      const j = await r.json();

      if (r.status === 403 && typeof j.waitSeconds === 'number') {
        setWait(j.waitSeconds);
        setInfo(null);
        return;
      }
      if (r.status === 410) {
        setErr(j.error || 'Screening has ended');
        return;
      }
      if (!r.ok) {
        setErr(j.error || 'Failed to open screening');
        return;
      }

      setWait(null);
      setInfo(j as WatchInfo);
      setCurrentSrc(j.streamUrl);
    } catch (e: any) {
      setErr(e.message || 'Network error');
    }
  }

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [showtimeId]);

  // Poll every 5s while waiting
  useEffect(() => {
    if (wait === null) return;
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
    // eslint-disable-next-line
  }, [wait]);

  // When user clicks Play: force unmuted, start playback, detect muted-autoplay
  useEffect(() => {
    if (!showPlayer || !videoRef.current || !currentSrc) return;
    const v = videoRef.current;
    v.muted = false;
    v.volume = 1;
    v.load();
    v.play()
      .then(() => {
        // Detect if browser silently muted us (autoplay policy)
        if (v.muted) {
          setNeedsUnmute(true);
          setIsMuted(true);
        }
      })
      .catch((e) => {
        console.warn('Playback blocked:', e);
        setNeedsUnmute(true);
      });
  }, [showPlayer, currentSrc]);

  // Also watch for the browser muting the element mid-playback
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const onVolume = () => {
      setIsMuted(v.muted || v.volume === 0);
      if (v.muted) setNeedsUnmute(true);
      else setNeedsUnmute(false);
    };
    v.addEventListener('volumechange', onVolume);
    return () => v.removeEventListener('volumechange', onVolume);
  }, [showPlayer, currentSrc]);

  function handleVideoError() {
    if (fallbackIdx < FALLBACK_URLS.length) {
      const nextUrl = FALLBACK_URLS[fallbackIdx];
      console.warn(`Stream failed, trying fallback: ${nextUrl}`);
      setFallbackIdx((i) => i + 1);
      setCurrentSrc(nextUrl);
      setLoaded(false);
      setVideoError(null);
    } else {
      setVideoError(
        'All video sources failed. Check your internet connection or try another browser.'
      );
    }
  }

  function unmuteNow() {
    const v = videoRef.current;
    if (!v) return;
    v.muted = false;
    v.volume = 1;
    v.play().catch(() => {});
    setIsMuted(false);
    setNeedsUnmute(false);
  }

  function toggleMute() {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setIsMuted(v.muted);
    if (!v.muted) setNeedsUnmute(false);
  }

  // ── Error state ─────────────────────────────────────────────
  if (err) {
    return (
      <div style={{ maxWidth: 560, margin: '60px auto', textAlign: 'center' }}>
        <div className="error-banner" style={{ marginBottom: 16 }}>{err}</div>
        <button className="ghost-btn" onClick={() => (window.location.hash = '#/')}>
          ← Back to Films
        </button>
      </div>
    );
  }

  if (!info && wait === null) {
    return <div className="loading-screen">Checking your ticket…</div>;
  }

  // ── Countdown state ─────────────────────────────────────────
  if (wait !== null) {
    const mm = String(Math.floor(wait / 60)).padStart(2, '0');
    const ss = String(wait % 60).padStart(2, '0');
    return (
      <div style={{ textAlign: 'center', padding: '80px 20px' }}>
        <div className="step-tag">Screening Locked</div>
        <h1 className="section-title">The curtain opens in</h1>
        <div
          style={{
            fontSize: 64,
            fontFamily: 'Cormorant Garamond',
            color: 'var(--accent)',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {mm}:{ss}
        </div>
        <p className="section-sub" style={{ margin: '20px auto' }}>
          Sit back. This page unlocks automatically when the screening begins.
        </p>
      </div>
    );
  }

  // ── Player state ────────────────────────────────────────────
  return (
    <div>
      <div className="step-tag">Now Playing</div>
      <h1 className="section-title">{info!.movieTitle}</h1>
      <p className="section-sub">Your private screening — enjoy.</p>

      {videoError && (
        <div className="error-banner" style={{ marginBottom: 14 }}>
          ⚠️ {videoError}
          <br />
          <a
            href={currentSrc || info!.streamUrl}
            target="_blank"
            rel="noreferrer"
            style={{ color: 'var(--accent)', textDecoration: 'underline' }}
          >
            Open video in a new tab →
          </a>
        </div>
      )}

      <div
        style={{
          position: 'relative',
          borderRadius: 16,
          overflow: 'hidden',
          border: '1px solid var(--panel-border)',
          boxShadow: 'var(--shadow)',
          background: '#000',
          aspectRatio: '16/9',
        }}
      >
        {!showPlayer && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'grid',
              placeItems: 'center',
              background:
                'radial-gradient(circle at 50% 40%, rgba(168,130,255,0.25), rgba(0,0,0,0.85))',
              cursor: 'pointer',
              zIndex: 2,
            }}
            onClick={() => setShowPlayer(true)}
          >
            <div style={{ textAlign: 'center' }}>
              <div
                style={{
                  width: 96,
                  height: 96,
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, var(--accent), var(--accent-2))',
                  display: 'grid',
                  placeItems: 'center',
                  margin: '0 auto 16px',
                  boxShadow: '0 20px 60px rgba(168,130,255,0.55)',
                }}
              >
                <svg viewBox="0 0 24 24" width="42" height="42" fill="#14091f">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </div>
              <div
                style={{
                  color: '#fff',
                  fontSize: 13,
                  letterSpacing: 2,
                  textTransform: 'uppercase',
                  opacity: 0.9,
                }}
              >
                Click to Play (with sound)
              </div>
            </div>
          </div>
        )}

        {showPlayer && currentSrc && (
          <video
            ref={videoRef}
            key={currentSrc}
            src={currentSrc}
            controls
            playsInline
            preload="auto"
            onLoadedData={() => {
              setLoaded(true);
              setVideoError(null);
            }}
            onError={handleVideoError}
            onVolumeChange={() => {
              const v = videoRef.current;
              if (!v) return;
              setIsMuted(v.muted || v.volume === 0);
              if (v.muted) setNeedsUnmute(true);
            }}
            style={{
              width: '100%',
              height: '100%',
              display: 'block',
              background: '#000',
              position: 'absolute',
              inset: 0,
            }}
          >
            Your browser does not support HTML5 video.
          </video>
        )}

        {/* Big "Tap to unmute" overlay when browser muted us */}
        {showPlayer && needsUnmute && (
          <div
            onClick={unmuteNow}
            style={{
              position: 'absolute',
              inset: 0,
              display: 'grid',
              placeItems: 'center',
              background: 'rgba(0,0,0,0.55)',
              cursor: 'pointer',
              zIndex: 3,
            }}
          >
            <div
              style={{
                background: 'linear-gradient(135deg, var(--accent), var(--accent-2))',
                color: '#14091f',
                padding: '14px 24px',
                borderRadius: 999,
                fontWeight: 700,
                fontSize: 14,
                letterSpacing: 1,
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                boxShadow: '0 20px 60px rgba(168,130,255,0.6)',
              }}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1-3.29-2.5-4.03v8.05c1.5-.73 2.5-2.25 2.5-4.02z" />
                <path d="M15 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
              </svg>
              Tap to Unmute
            </div>
          </div>
        )}
      </div>

      {/* Mute toggle + status bar under player */}
      {showPlayer && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 14,
            marginTop: 12,
            flexWrap: 'wrap',
          }}
        >
          <button
            onClick={toggleMute}
            className="ghost-btn"
            style={{ width: 'auto', padding: '8px 16px' }}
            aria-label={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? '🔇 Unmute' : '🔊 Mute'}
          </button>
          <span style={{ color: 'var(--muted)', fontSize: 12 }}>
            {isMuted ? 'Currently muted' : 'Sound on'}
          </span>
        </div>
      )}

      {showPlayer && !loaded && !videoError && (
        <p
          style={{
            color: 'var(--muted)',
            fontSize: 12,
            marginTop: 10,
            textAlign: 'center',
            letterSpacing: 1,
          }}
        >
          Loading stream…
        </p>
      )}

      <p
        style={{
          color: 'var(--muted)',
          fontSize: 12,
          marginTop: 12,
          textAlign: 'center',
        }}
      >
        Ticket verified · Stream ends {new Date(info!.endsAt).toLocaleTimeString()}
      </p>
    </div>
  );
}