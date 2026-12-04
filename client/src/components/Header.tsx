export default function Header() {
  return (
    <header className="header">
      <div className="brand">
        <div className="brand-mark"><span>L</span></div>
        <div>
          <div className="brand-name">LUMIÈ<em>RE</em></div>
          <div className="tagline">Cinema · Réserve</div>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12, color: 'var(--muted)' }}>
        <span className="conn-dot conn-live" />
        <span style={{ letterSpacing: 2, textTransform: 'uppercase' }}>Live</span>
      </div>
    </header>
  );
}