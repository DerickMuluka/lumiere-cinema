import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';

const clients = new Set<WebSocket>();

export function initWebSocket(server: Server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (socket) => {
    clients.add(socket);
    socket.on('close', () => clients.delete(socket));
    socket.on('error', () => clients.delete(socket));
    socket.send(JSON.stringify({ type: 'hello' }));
  });

  return wss;
}

/** Broadcast a lightweight signal — clients refetch full state. */
export function broadcastSeatUpdate(showtimeId: number) {
  const payload = JSON.stringify({ type: 'seats:updated', showtimeId });
  for (const c of clients) {
    if (c.readyState === WebSocket.OPEN) c.send(payload);
  }
}