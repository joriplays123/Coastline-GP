import type {
  CarCustomization,
  LightingPreset,
  MultiplayerRoomState,
  TrackId,
  WeatherPreset,
} from './types';

export interface TelemetryPacket {
  x: number;
  y: number;
  z: number;
  h: number;
  vf: number;
  laps: number;
  maxFine: number;
  nitroOn: boolean;
  drifting: boolean;
  finished: boolean;
  finishTime: number | null;
  best: number;
  top: number;
  driftScore: number;
}

export interface MultiplayerEvents {
  onConnected: (connected: boolean, myId: string | null) => void;
  onRoomState: (room: MultiplayerRoomState | null) => void;
  onRaceStart: (room: MultiplayerRoomState) => void;
  onReturnLobby?: (room: MultiplayerRoomState) => void;
  onTelemetry: (peerId: string, packet: TelemetryPacket) => void;
  onPeerLeft: (peerId: string) => void;
  onError: (msg: string) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private events: MultiplayerEvents;
  public myId: string | null = null;
  public connected = false;
  private reconnectTimer: number | null = null;
  private manuallyClosed = false;

  constructor(events: MultiplayerEvents) {
    this.events = events;
  }

  public connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.manuallyClosed = false;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.addEventListener('open', () => {
        this.connected = true;
        this.events.onConnected(true, this.myId);
      });

      ws.addEventListener('message', (ev) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        const type = String(msg.type || '');
        if (type === 'welcome') {
          this.myId = String(msg.id || '');
          this.events.onConnected(true, this.myId);
        } else if (type === 'room:state') {
          this.events.onRoomState((msg.room as MultiplayerRoomState) || null);
        } else if (type === 'race:start') {
          if (msg.room) this.events.onRaceStart(msg.room as MultiplayerRoomState);
        } else if (type === 'room:lobby') {
          if (msg.room) {
            const room = msg.room as MultiplayerRoomState;
            this.events.onRoomState(room);
            this.events.onReturnLobby?.(room);
          }
        } else if (type === 'race:telemetry') {
          if (msg.id && msg.payload) {
            this.events.onTelemetry(String(msg.id), msg.payload as TelemetryPacket);
          }
        } else if (type === 'peer:left') {
          if (msg.id) this.events.onPeerLeft(String(msg.id));
        } else if (type === 'error') {
          this.events.onError(String(msg.message || 'Multiplayer error'));
        }
      });

      ws.addEventListener('close', () => {
        this.connected = false;
        this.events.onConnected(false, this.myId);
        if (!this.manuallyClosed) {
          this.reconnectTimer = window.setTimeout(() => this.connect(), 2500);
        }
      });

      ws.addEventListener('error', () => {
        this.connected = false;
        this.events.onConnected(false, this.myId);
      });
    } catch {
      this.connected = false;
      this.events.onConnected(false, null);
    }
  }

  private send(msg: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  public createRoom(opts: {
    name: string;
    carIndex: number;
    custom: CarCustomization;
    trackId: TrackId;
    reverse: boolean;
    lighting: LightingPreset;
    weather: WeatherPreset;
    laps: number;
    fillAI: boolean;
  }): void {
    this.send({ type: 'room:create', ...opts });
  }

  public joinRoom(opts: {
    code: string;
    name: string;
    carIndex: number;
    custom: CarCustomization;
  }): void {
    this.send({ type: 'room:join', ...opts });
  }

  public leaveRoom(): void {
    this.send({ type: 'room:leave' });
    this.events.onRoomState(null);
  }

  public updateSettings(settings: {
    trackId?: TrackId;
    reverse?: boolean;
    lighting?: LightingPreset;
    weather?: WeatherPreset;
    laps?: number;
    fillAI?: boolean;
  }): void {
    this.send({ type: 'room:settings', ...settings });
  }

  public updateMember(opts: {
    name?: string;
    carIndex?: number;
    custom?: CarCustomization;
    ready?: boolean;
  }): void {
    this.send({ type: 'room:member', ...opts });
  }

  public startRace(): void {
    this.send({ type: 'room:start' });
  }

  public returnToLobby(): void {
    this.send({ type: 'room:lobby' });
  }

  public voteRematch(): void {
    this.send({ type: 'race:rematch' });
  }

  public sendTelemetry(payload: TelemetryPacket): void {
    this.send({ type: 'race:telemetry', payload });
  }

  public dispose(): void {
    this.manuallyClosed = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
