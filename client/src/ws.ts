type Handler = (showtimeId: number) => void;

let socket: WebSocket | null = null;
const handlers = new Set<Handler>();

export function connectWebSocket() {
  if (socket && socket.readyState <= WebSocket.OPEN) return;

  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  socket = new WebSocket(`${proto}://${location.host}/ws`);

  socket.onmessage = (ev) => {
    try {
      const msg = JSON.parse(ev.data);
      if (msg.type === 'seats:updated' && typeof msg.showtimeId === 'number') {
        handlers.forEach((h) => h(msg.showtimeId));
      }
    } catch {
      /* ignore */
    }
  };

  socket.onclose = () => {
    socket = null;
    setTimeout(connectWebSocket, 1500);
  };
}

export function onSeatUpdate(handler: Handler): () => void {
  handlers.add(handler);
  return () => handlers.delete(handler);
}