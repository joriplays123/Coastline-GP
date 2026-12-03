import React, { useState } from 'react';
import { Copy, Flag, LogOut, Plus, Users, Wifi, WifiOff } from 'lucide-react';
import { CARS, PAINT_PALETTE, TRACK_LIST } from '../game/data';
import type {
  LightingPreset,
  MultiplayerRoomState,
  TrackId,
  WeatherPreset,
} from '../game/types';

interface MultiplayerViewProps {
  connected: boolean;
  myId: string | null;
  room: MultiplayerRoomState | null;
  driverName: string;
  mpError: string | null;
  onUpdateDriverName: (name: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onUpdateSettings: (patch: {
    trackId?: TrackId;
    reverse?: boolean;
    lighting?: LightingPreset;
    weather?: WeatherPreset;
    laps?: number;
    fillAI?: boolean;
  }) => void;
  onStartRace: () => void;
}

export const MultiplayerView: React.FC<MultiplayerViewProps> = ({
  connected,
  myId,
  room,
  driverName,
  mpError,
  onUpdateDriverName,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onUpdateSettings,
  onStartRace,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const isHost = !!(room && myId && room.hostId === myId);

  const handleCopy = () => {
    if (!room) return;
    navigator.clipboard?.writeText(room.code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="fixed inset-x-0 top-14 bottom-0 z-20 overflow-y-auto cgp-scroll p-4 sm:p-6 md:p-8 bg-[#050c17]/78">
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Header & Connection State */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-[#081221]/94 border border-white/12 p-5">
          <div>
            <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
              Live Multiplayer Rooms
            </h2>
            <p className="text-xs text-slate-400">
              Instant 4-character room codes · real-time WebSocket car telemetry · up to 6 drivers
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs font-display font-bold uppercase tracking-wider">
            {connected ? (
              <span className="flex items-center gap-1.5 text-[#22e3d2]">
                <Wifi className="w-4 h-4" /> Server Online
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-rose-400">
                <WifiOff className="w-4 h-4" /> Reconnecting...
              </span>
            )}
          </div>
        </div>

        {mpError && (
          <div className="bg-rose-500/15 border border-rose-500/50 px-4 py-3 text-xs text-rose-200 font-medium">
            {mpError}
          </div>
        )}

        {!room ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Host a Room */}
            <div className="bg-[#081221]/94 border border-white/12 p-5 space-y-4">
              <div>
                <h3 className="font-display text-lg font-bold text-white uppercase">
                  Host New Session
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Create a private room code and choose circuit, weather, and AI grid backfill.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-display tracking-wider uppercase text-slate-400 mb-1">
                  Your Driver Name
                </label>
                <input
                  type="text"
                  maxLength={16}
                  value={driverName}
                  onChange={(e) => onUpdateDriverName(e.target.value)}
                  className="w-full bg-white/5 border border-white/15 px-3 py-2 text-sm text-white outline-none focus:border-[#22e3d2]"
                />
              </div>

              <button
                onClick={onCreateRoom}
                disabled={!connected}
                className="w-full py-3.5 bg-[#22e3d2] hover:bg-[#49f3e4] text-[#04121b] font-display font-bold text-xs tracking-[0.18em] uppercase cursor-pointer disabled:opacity-45 flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Create Room
              </button>
            </div>

            {/* Join a Room */}
            <div className="bg-[#081221]/94 border border-white/12 p-5 space-y-4">
              <div>
                <h3 className="font-display text-lg font-bold text-white uppercase">
                  Join Existing Room
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Enter the 4-character code shared by the room host.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-display tracking-wider uppercase text-slate-400 mb-1">
                  Room Code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="e.g. GP4X"
                  className="w-full bg-white/5 border border-white/15 px-3 py-2 text-base font-mono-num tracking-[0.25em] uppercase text-white outline-none focus:border-[#22e3d2]"
                />
              </div>

              <button
                onClick={() => onJoinRoom(joinCode)}
                disabled={!connected || joinCode.trim().length < 3}
                className="w-full py-3.5 bg-[#ff9f38] hover:bg-[#ffb561] text-[#07111f] font-display font-bold text-xs tracking-[0.18em] uppercase cursor-pointer disabled:opacity-45 flex items-center justify-center gap-2"
              >
                <Users className="w-4 h-4" />
                Join Room
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-[#081221]/94 border border-white/12 p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div className="flex items-center gap-4">
                <div>
                  <div className="text-[10px] font-display tracking-[0.2em] text-slate-400 uppercase">
                    Room Code
                  </div>
                  <div className="font-mono-num text-3xl font-bold text-[#22e3d2] tracking-[0.18em]">
                    {room.code}
                  </div>
                </div>
                <button
                  onClick={handleCopy}
                  className="px-3 py-1.5 bg-white/8 hover:bg-white/14 border border-white/15 text-xs font-display uppercase tracking-wider text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copied ? 'Copied' : 'Copy Code'}
                </button>
              </div>

              <button
                onClick={onLeaveRoom}
                className="px-3.5 py-2 bg-white/5 hover:bg-rose-500/20 border border-white/15 hover:border-rose-500/50 text-xs font-display font-semibold uppercase tracking-wider text-slate-200 flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Leave Room
              </button>
            </div>

            {/* Host Race Configuration */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[10px] font-display tracking-wider uppercase text-slate-400 mb-1">
                  Circuit
                </label>
                <select
                  disabled={!isHost}
                  value={room.trackId}
                  onChange={(e) => onUpdateSettings({ trackId: e.target.value as TrackId })}
                  className="w-full bg-[#0d1a2e] border border-white/15 px-2.5 py-2 text-xs text-white disabled:opacity-60"
                >
                  {TRACK_LIST.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-display tracking-wider uppercase text-slate-400 mb-1">
                  Direction & Laps
                </label>
                <div className="flex gap-1.5">
                  <button
                    disabled={!isHost}
                    onClick={() => onUpdateSettings({ reverse: !room.reverse })}
                    className={`flex-1 py-2 border text-[11px] font-display uppercase cursor-pointer disabled:opacity-60 ${
                      room.reverse
                        ? 'bg-[#ff9f38]/20 border-[#ff9f38] text-[#ff9f38]'
                        : 'bg-[#0d1a2e] border-white/15 text-slate-200'
                    }`}
                  >
                    {room.reverse ? 'REV' : 'FWD'}
                  </button>
                  <select
                    disabled={!isHost}
                    value={room.laps}
                    onChange={(e) => onUpdateSettings({ laps: Number(e.target.value) })}
                    className="w-20 bg-[#0d1a2e] border border-white/15 px-2 py-2 text-xs text-white disabled:opacity-60"
                  >
                    {[1, 3, 5].map((l) => (
                      <option key={l} value={l}>
                        {l} Laps
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-display tracking-wider uppercase text-slate-400 mb-1">
                  Time & Weather
                </label>
                <div className="flex gap-1.5">
                  <select
                    disabled={!isHost}
                    value={room.lighting}
                    onChange={(e) => onUpdateSettings({ lighting: e.target.value as LightingPreset })}
                    className="flex-1 bg-[#0d1a2e] border border-white/15 px-2 py-2 text-xs text-white disabled:opacity-60"
                  >
                    <option value="day">Day</option>
                    <option value="sunset">Sunset</option>
                    <option value="night">Night</option>
                  </select>
                  <select
                    disabled={!isHost}
                    value={room.weather}
                    onChange={(e) => onUpdateSettings({ weather: e.target.value as WeatherPreset })}
                    className="flex-1 bg-[#0d1a2e] border border-white/15 px-2 py-2 text-xs text-white disabled:opacity-60"
                  >
                    <option value="clear">Clear</option>
                    <option value="rain">Rain</option>
                    <option value="fog">Fog</option>
                  </select>
                </div>
              </div>

              <div className="flex items-end">
                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer py-2">
                  <input
                    type="checkbox"
                    disabled={!isHost}
                    checked={room.fillAI}
                    onChange={(e) => onUpdateSettings({ fillAI: e.target.checked })}
                  />
                  Fill grid with AI
                </label>
              </div>
            </div>

            {/* Drivers Roster */}
            <div className="space-y-2">
              <div className="text-[11px] font-display tracking-wider uppercase text-slate-400">
                Starting Grid ({room.members.length}/6 Human Drivers)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {room.members.map((m) => {
                  const paintCss = PAINT_PALETTE[m.custom.paint]?.css || '#19c3ff';
                  const carName = CARS[m.carIndex]?.name || 'Vortex GT';
                  return (
                    <div
                      key={m.id}
                      className="flex items-center justify-between bg-white/[0.04] border border-white/12 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-3 h-7 shrink-0 border border-white/30"
                          style={{ backgroundColor: paintCss }}
                        />
                        <div className="min-w-0">
                          <div className="font-display font-bold text-sm text-white truncate">
                            {m.name} {m.id === myId ? '(YOU)' : ''}
                          </div>
                          <div className="text-xs text-slate-400">{carName}</div>
                        </div>
                      </div>
                      <span className="text-[10px] font-display font-bold tracking-widest uppercase text-[#22e3d2]">
                        {m.isHost ? 'HOST' : 'READY'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {isHost ? (
              <button
                onClick={onStartRace}
                className="w-full py-3.5 bg-[#22e3d2] hover:bg-[#49f3e4] text-[#04121b] font-display font-bold text-sm tracking-[0.2em] uppercase cursor-pointer flex items-center justify-center gap-2"
              >
                <Flag className="w-4 h-4" />
                Start Multiplayer Race
              </button>
            ) : (
              <div className="text-center py-3 bg-white/5 border border-white/10 text-xs font-display tracking-widest uppercase text-[#ff9f38]">
                Waiting for host to launch race...
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
