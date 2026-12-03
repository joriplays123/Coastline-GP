import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import { WebSocketServer, type WebSocket } from 'ws';

interface CarCustomizationPayload {
  paint: number;
  rimStyle: number;
  spoilerStyle: number;
  bodyKit: number;
  decal: number;
  raceNumber: number;
  rideHeight: number;
  tint: number;
  underglow: number;
}

interface RoomMember {
  id: string;
  name: string;
  carIndex: number;
  custom: CarCustomizationPayload;
  ready: boolean;
  isHost: boolean;
  ws: WebSocket;
}

const MAX_CAR_INDEX = 18;

interface RoomState {
  code: string;
  hostId: string;
  trackId: 'coast' | 'city' | 'alpine' | 'canyon' | 'jungle';
  reverse: boolean;
  lighting: 'day' | 'sunset' | 'night';
  weather: 'clear' | 'rain' | 'fog';
  laps: number;
  fillAI: boolean;
  phase: 'lobby' | 'countdown' | 'racing';
  members: Map<string, RoomMember>;
  rematchVotes: Set<string>;
}

const PORT = Number(process.env.PORT) || 3000;
const rooms = new Map<string, RoomState>();
const socketMeta = new Map<WebSocket, { clientId: string; roomCode: string | null }>();

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

function makeClientId(): string {
  return 'p_' + Math.random().toString(36).slice(2, 10);
}

function sanitizeCustom(raw: unknown): CarCustomizationPayload {
  const c = (raw && typeof raw === 'object' ? raw : {}) as Partial<CarCustomizationPayload>;
  return {
    paint: Math.max(0, Math.min(7, Number(c.paint) || 0)),
    rimStyle: Math.max(0, Math.min(3, Number(c.rimStyle) || 0)),
    spoilerStyle: Math.max(0, Math.min(2, Number(c.spoilerStyle) || 0)),
    bodyKit: Math.max(0, Math.min(2, Number(c.bodyKit) || 0)),
    decal: Math.max(0, Math.min(3, Number(c.decal) || 0)),
    raceNumber: Math.max(0, Math.min(5, Number(c.raceNumber) || 0)),
    rideHeight: Math.max(-2, Math.min(2, Number(c.rideHeight) || 0)),
    tint: c.tint ? 1 : 0,
    underglow: Math.max(0, Math.min(2, Number(c.underglow) || 0)),
  };
}

function send(ws: WebSocket, msg: Record<string, unknown>): void {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify(msg));
  }
}

function serializeRoom(room: RoomState) {
  return {
    code: room.code,
    hostId: room.hostId,
    trackId: room.trackId,
    reverse: room.reverse,
    lighting: room.lighting,
    weather: room.weather,
    laps: room.laps,
    fillAI: room.fillAI,
    phase: room.phase,
    rematchVotes: Array.from(room.rematchVotes),
    members: Array.from(room.members.values()).map((m) => ({
      id: m.id,
      name: m.name,
      carIndex: m.carIndex,
      custom: m.custom,
      ready: m.ready,
      isHost: m.isHost,
    })),
  };
}

function broadcastRoomState(room: RoomState): void {
  const payload = serializeRoom(room);
  for (const member of room.members.values()) {
    send(member.ws, { type: 'room:state', room: payload });
  }
}

function launchRoomRace(room: RoomState): void {
  room.phase = 'racing';
  room.rematchVotes.clear();
  const payload = serializeRoom(room);
  for (const m of room.members.values()) {
    send(m.ws, { type: 'race:start', room: payload });
  }
}

function leaveCurrentRoom(ws: WebSocket): void {
  const meta = socketMeta.get(ws);
  if (!meta || !meta.roomCode) return;
  const room = rooms.get(meta.roomCode);
  meta.roomCode = null;
  if (!room) return;

  room.members.delete(meta.clientId);
  room.rematchVotes.delete(meta.clientId);
  if (room.members.size === 0) {
    rooms.delete(room.code);
    return;
  }

  if (room.hostId === meta.clientId) {
    const nextHost = room.members.values().next().value as RoomMember | undefined;
    if (nextHost) {
      room.hostId = nextHost.id;
      nextHost.isHost = true;
      nextHost.ready = true;
    }
  }

  for (const m of room.members.values()) {
    send(m.ws, { type: 'peer:left', id: meta.clientId });
  }
  broadcastRoomState(room);
}

async function startServer(): Promise<void> {
  const app = express();
  const server = http.createServer(app);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const clientId = makeClientId();
    socketMeta.set(ws, { clientId, roomCode: null });
    send(ws, { type: 'welcome', id: clientId });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }
      const meta = socketMeta.get(ws);
      if (!meta) return;

      const type = String(msg.type || '');

      if (type === 'room:create') {
        leaveCurrentRoom(ws);
        const code = makeRoomCode();
        const name = String(msg.name || 'Host Driver').trim().slice(0, 16) || 'Host Driver';
        const trackId =
          msg.trackId === 'city' ||
          msg.trackId === 'alpine' ||
          msg.trackId === 'canyon' ||
          msg.trackId === 'jungle'
            ? msg.trackId
            : 'coast';
        const lighting =
          msg.lighting === 'day' || msg.lighting === 'night' ? msg.lighting : 'sunset';
        const weather =
          msg.weather === 'rain' || msg.weather === 'fog' ? msg.weather : 'clear';

        const room: RoomState = {
          code,
          hostId: meta.clientId,
          trackId,
          reverse: !!msg.reverse,
          lighting,
          weather,
          laps: Math.max(1, Math.min(5, Number(msg.laps) || 3)),
          fillAI: msg.fillAI !== false,
          phase: 'lobby',
          members: new Map(),
          rematchVotes: new Set(),
        };
        room.members.set(meta.clientId, {
          id: meta.clientId,
          name,
          carIndex: Math.max(0, Math.min(MAX_CAR_INDEX, Number(msg.carIndex) || 0)),
          custom: sanitizeCustom(msg.custom),
          ready: true,
          isHost: true,
          ws,
        });
        rooms.set(code, room);
        meta.roomCode = code;
        broadcastRoomState(room);
        return;
      }

      if (type === 'room:join') {
        const code = String(msg.code || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          send(ws, { type: 'error', message: `Room "${code}" not found.` });
          return;
        }
        if (room.members.size >= 6) {
          send(ws, { type: 'error', message: 'Room is full (6/6 drivers).' });
          return;
        }
        if (room.phase !== 'lobby') {
          send(ws, { type: 'error', message: 'Race already in progress in that room.' });
          return;
        }
        leaveCurrentRoom(ws);
        const name = String(msg.name || 'Challenger').trim().slice(0, 16) || 'Challenger';
        room.members.set(meta.clientId, {
          id: meta.clientId,
          name,
          carIndex: Math.max(0, Math.min(MAX_CAR_INDEX, Number(msg.carIndex) || 0)),
          custom: sanitizeCustom(msg.custom),
          ready: true,
          isHost: false,
          ws,
        });
        meta.roomCode = code;
        broadcastRoomState(room);
        return;
      }

      if (type === 'room:leave') {
        leaveCurrentRoom(ws);
        return;
      }

      if (!meta.roomCode) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;

      if (type === 'room:settings' && room.hostId === meta.clientId && room.phase === 'lobby') {
        if (
          msg.trackId === 'coast' ||
          msg.trackId === 'city' ||
          msg.trackId === 'alpine' ||
          msg.trackId === 'canyon' ||
          msg.trackId === 'jungle'
        ) {
          room.trackId = msg.trackId;
        }
        if (typeof msg.reverse === 'boolean') room.reverse = msg.reverse;
        if (msg.lighting === 'day' || msg.lighting === 'sunset' || msg.lighting === 'night') {
          room.lighting = msg.lighting;
        }
        if (msg.weather === 'clear' || msg.weather === 'rain' || msg.weather === 'fog') {
          room.weather = msg.weather;
        }
        if (typeof msg.laps === 'number') {
          room.laps = Math.max(1, Math.min(5, Math.round(msg.laps)));
        }
        if (typeof msg.fillAI === 'boolean') room.fillAI = msg.fillAI;
        broadcastRoomState(room);
        return;
      }

      if (type === 'room:member') {
        const member = room.members.get(meta.clientId);
        if (!member) return;
        if (typeof msg.name === 'string' && msg.name.trim()) {
          member.name = msg.name.trim().slice(0, 16);
        }
        if (typeof msg.carIndex === 'number') {
          member.carIndex = Math.max(0, Math.min(MAX_CAR_INDEX, Math.round(msg.carIndex)));
        }
        if (msg.custom) {
          member.custom = sanitizeCustom(msg.custom);
        }
        if (typeof msg.ready === 'boolean') {
          member.ready = member.isHost ? true : msg.ready;
        }
        broadcastRoomState(room);
        return;
      }

      if (type === 'room:start' && room.hostId === meta.clientId) {
        launchRoomRace(room);
        return;
      }

      if (type === 'race:rematch') {
        if (!room.members.has(meta.clientId)) return;
        if (room.rematchVotes.has(meta.clientId)) {
          room.rematchVotes.delete(meta.clientId);
        } else {
          room.rematchVotes.add(meta.clientId);
        }
        if (room.rematchVotes.size >= room.members.size && room.members.size > 0) {
          launchRoomRace(room);
        } else {
          broadcastRoomState(room);
        }
        return;
      }

      if (type === 'room:lobby' && room.hostId === meta.clientId) {
        room.phase = 'lobby';
        room.rematchVotes.clear();
        const payload = serializeRoom(room);
        for (const m of room.members.values()) {
          send(m.ws, { type: 'room:lobby', room: payload });
        }
        return;
      }

      if (type === 'race:telemetry') {
        const out = JSON.stringify({
          type: 'race:telemetry',
          id: meta.clientId,
          payload: msg.payload,
        });
        for (const m of room.members.values()) {
          if (m.id !== meta.clientId && m.ws.readyState === 1) {
            m.ws.send(out);
          }
        }
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(ws);
      socketMeta.delete(ws);
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Coastline GP server listening on http://localhost:${PORT}`);
  });
}

void startServer();
