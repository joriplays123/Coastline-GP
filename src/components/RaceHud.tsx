import React, { useEffect, useRef } from 'react';
import {
  Camera,
  Ghost,
  LogOut,
  Menu,
  Pause,
  Play,
  RotateCcw,
  Users,
  Volume2,
  VolumeX,
  Home,
} from 'lucide-react';
import {
  DRIFT_CHALLENGE_TARGET,
  formatDelta,
  formatLapTime,
  TRACKS,
} from '../game/data';
import type { HudSnapshot, RaceMode, TrackId } from '../game/types';

interface RaceHudProps {
  hud: HudSnapshot;
  mode: RaceMode;
  trackId: TrackId;
  reverse: boolean;
  isMpHost?: boolean;
  mpRoomCode?: string;
  onAttachMinimap: (canvas: HTMLCanvasElement | null) => void;
  onPauseToggle: () => void;
  onRestart: () => void;
  onResetCar?: () => void;
  onBackToRoomLobby?: () => void;
  onQuitRoom?: () => void;
  onExitToMenu: () => void;
  onCycleCamera: () => void;
  onToggleMute: () => void;
  onToggleGhost: () => void;
  onTouchKey: (
    key: 'left' | 'right' | 'gas' | 'brake' | 'drift' | 'nitro',
    pressed: boolean
  ) => void;
}

export const RaceHud: React.FC<RaceHudProps> = ({
  hud,
  mode,
  trackId,
  reverse,
  isMpHost = false,
  mpRoomCode,
  onAttachMinimap,
  onPauseToggle,
  onRestart,
  onResetCar,
  onBackToRoomLobby,
  onQuitRoom,
  onExitToMenu,
  onCycleCamera,
  onToggleMute,
  onToggleGhost,
  onTouchKey,
}) => {
  const mapRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    onAttachMinimap(mapRef.current);
    return () => onAttachMinimap(null);
  }, [onAttachMinimap]);

  const isMp = mode === 'multiplayer';
  const isTimeTrial = mode === 'timetrial';
  const isChallenge = mode === 'challenge';
  const isFreeDrive = mode === 'freedrive';

  const nitroPct = Math.max(0, Math.min(100, (hud.nitro / Math.max(1, hud.nitroCapacity)) * 100));
  const condPct = Math.max(0, 100 - hud.damage);

  const touchHandlers = (
    key: 'left' | 'right' | 'gas' | 'brake' | 'drift' | 'nitro'
  ) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      onTouchKey(key, true);
    },
    onPointerUp: () => onTouchKey(key, false),
    onPointerCancel: () => onTouchKey(key, false),
    onLostPointerCapture: () => onTouchKey(key, false),
  });

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Nitro Screen Edge Vignette */}
      {hud.nitroActive && !hud.paused && (
        <div className="fixed inset-0 pointer-events-none nitro-vignette" />
      )}

      {/* Top Row: Left Telemetry + Center Track Ribbon + Right Minimap & Controls */}
      <div className="flex items-start justify-between p-3 sm:p-5 gap-3">
        {/* Top-Left: Position, Lap, Timers & Ghost Split */}
        <div className="bg-[#060f1d]/84 border border-white/12 px-4 py-3 min-w-[205px] space-y-2">
          <div className="flex items-baseline justify-between gap-4 border-b border-white/10 pb-2">
            {!isTimeTrial && !isFreeDrive ? (
              <div>
                <div className="text-[10px] font-display tracking-[0.2em] text-slate-400 uppercase">
                  Position
                </div>
                <div className="font-display font-bold text-2xl text-white leading-none tabular-nums">
                  P{hud.position}
                  <span className="text-sm text-slate-400 font-normal">/{hud.totalRacers}</span>
                </div>
              </div>
            ) : (
              <div>
                <div className="text-[10px] font-display tracking-[0.2em] text-slate-400 uppercase">
                  Session
                </div>
                <div className="font-display font-bold text-lg text-[#22e3d2] uppercase leading-none">
                  {isTimeTrial ? 'Time Trial' : 'Free Drive'}
                </div>
              </div>
            )}

            <div className="text-right">
              <div className="text-[10px] font-display tracking-[0.2em] text-slate-400 uppercase">
                Lap
              </div>
              <div className="font-display font-bold text-2xl text-[#22e3d2] leading-none tabular-nums">
                {hud.lap}
                {!isFreeDrive && (
                  <span className="text-sm text-slate-400 font-normal">/{hud.totalLaps}</span>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-1 text-xs">
            <div className="flex justify-between gap-4">
              <span className="text-slate-400">RACE TIME</span>
              <span className="font-mono-num font-bold text-white">
                {formatLapTime(hud.raceTime)}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-400">CURRENT LAP</span>
              <span className="font-mono-num text-slate-200">
                {formatLapTime(hud.currentLapTime)}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-400">BEST LAP</span>
              <span className="font-mono-num text-[#ff9f38]">
                {hud.bestLapTime > 0 ? formatLapTime(hud.bestLapTime) : '--:--.--'}
              </span>
            </div>
            <div className="flex justify-between gap-4 md:hidden">
              <span className="text-slate-400">SURFACE</span>
              <span className="font-display font-semibold uppercase text-[#22e3d2]">
                {hud.surfaceLabel}
              </span>
            </div>
          </div>

          {isTimeTrial && hud.ghostHasRecord && (
            <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2 pointer-events-auto">
              <div>
                <div className="text-[9px] font-display tracking-widest uppercase text-slate-400">
                  vs Ghost
                </div>
                <div
                  className={`font-mono-num text-xs font-bold ${
                    hud.ghostDelta !== null && hud.ghostDelta <= 0
                      ? 'text-[#22e3d2]'
                      : 'text-rose-400'
                  }`}
                >
                  {formatDelta(hud.ghostDelta)}
                </div>
              </div>
              <button
                onClick={onToggleGhost}
                className={`px-2 py-1 border text-[10px] font-display uppercase tracking-wider cursor-pointer flex items-center gap-1 ${
                  hud.ghostEnabled
                    ? 'bg-[#22e3d2]/15 border-[#22e3d2] text-[#22e3d2]'
                    : 'bg-white/5 border-white/15 text-slate-400'
                }`}
              >
                <Ghost className="w-3 h-3" />
                [G] {hud.ghostEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
          )}

          {isChallenge && (
            <div className="pt-2 border-t border-white/10">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-300 uppercase font-display">Drift Target</span>
                <span className="font-mono-num font-bold text-[#ff9f38]">
                  {hud.driftScore.toLocaleString()} / {DRIFT_CHALLENGE_TARGET.toLocaleString()}
                </span>
              </div>
              <div className="h-1.5 bg-white/10 mt-1 overflow-hidden">
                <div
                  className="h-full bg-[#ff9f38]"
                  style={{
                    width: `${Math.min(100, (hud.driftScore / DRIFT_CHALLENGE_TARGET) * 100)}%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Top-Center: Track & Mode Ribbon */}
        <div className="hidden md:block bg-[#060f1d]/80 border border-white/10 px-4 py-1.5 text-center">
          <div className="font-display text-xs font-bold tracking-[0.2em] uppercase text-white">
            {TRACKS[trackId].name} {reverse ? '· REV' : ''}
            <span className="text-[#22e3d2] ml-2">
              / {mode.toUpperCase()} {mode === 'championship' ? `· R${hud.championshipRound}/${hud.championshipRoundsTotal}` : ''}
            </span>
          </div>
          <div
            className={`text-[10px] font-display font-semibold tracking-[0.18em] uppercase mt-0.5 ${
              hud.surfaceType === 'ice'
                ? 'text-sky-300'
                : hud.surfaceType === 'dirt' || hud.surfaceType === 'sandstone'
                  ? 'text-[#ff9f38]'
                  : hud.surfaceType === 'boardwalk'
                    ? 'text-amber-300'
                    : hud.surfaceType === 'glass'
                      ? 'text-[#22e3d2]'
                      : hud.surfaceType === 'mossstone'
                        ? 'text-emerald-300'
                        : 'text-slate-400'
            }`}
          >
            Surface: {hud.surfaceLabel}
          </div>
        </div>

        {/* Top-Right: Minimap & Quick Actions */}
        <div className="flex flex-col items-end gap-2">
          <div className="bg-[#060f1d]/84 border border-white/12 p-2">
            <canvas ref={mapRef} width={144} height={144} className="w-28 h-28 sm:w-36 sm:h-36 block" />
          </div>

          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              onClick={onCycleCamera}
              title="Camera [C]"
              className="p-2 bg-[#060f1d]/88 border border-white/15 text-slate-200 hover:border-[#22e3d2] cursor-pointer"
            >
              <Camera className="w-4 h-4" />
            </button>
            <button
              onClick={onToggleMute}
              title="Mute [M]"
              className="p-2 bg-[#060f1d]/88 border border-white/15 text-slate-200 hover:border-[#22e3d2] cursor-pointer"
            >
              {hud.muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-[#22e3d2]" />}
            </button>
            <button
              onClick={onPauseToggle}
              title={isMp ? 'Room Menu [P / Esc]' : 'Pause [P / Esc]'}
              className="p-2 bg-[#060f1d]/88 border border-white/15 text-slate-200 hover:border-[#ff9f38] cursor-pointer"
            >
              {isMp ? <Menu className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Center Countdown Lights */}
      {hud.state === 'countdown' && !hud.paused && (
        <div className="fixed inset-x-0 top-24 flex flex-col items-center gap-3 pointer-events-none">
          <div className="flex items-center gap-3 bg-[#060e1a]/92 border border-white/15 px-5 py-3">
            {[3, 2, 1].map((n) => {
              const lit = hud.countdownStep <= n && hud.countdownStep > 0;
              return (
                <div
                  key={n}
                  className={`w-7 h-7 rounded-full border-2 transition-all ${
                    lit
                      ? 'bg-rose-500 border-rose-300 shadow-[0_0_22px_rgba(244,63,94,0.95)]'
                      : 'bg-rose-950/50 border-white/15'
                  }`}
                />
              );
            })}
          </div>
          <div className="font-display text-3xl font-bold italic tracking-widest text-white uppercase drop-shadow">
            {hud.countdownStep > 0 ? hud.countdownStep : 'GO!'}
          </div>
        </div>
      )}

      {/* Center Transient Race Banner */}
      {(hud.bannerText || hud.subBannerText) && !hud.paused && (
        <div className="fixed inset-x-0 top-32 flex flex-col items-center pointer-events-none text-center px-4">
          {hud.bannerText && (
            <div className="font-display text-4xl sm:text-5xl font-bold italic tracking-wider text-white uppercase drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)]">
              {hud.bannerText}
            </div>
          )}
          {hud.subBannerText && (
            <div className="mt-1 px-4 py-1 bg-[#060f1d]/88 border border-[#22e3d2]/50 font-display text-xs sm:text-sm font-bold tracking-[0.2em] text-[#22e3d2] uppercase">
              {hud.subBannerText}
            </div>
          )}
        </div>
      )}

      {/* Wrong Way Alert */}
      {hud.wrongWay && hud.state === 'racing' && (
        <div className="fixed inset-x-0 top-48 flex justify-center pointer-events-none">
          <div className="px-5 py-2 bg-rose-600/90 border border-rose-300 font-display text-sm font-bold tracking-[0.22em] text-white uppercase">
            Wrong Way · Press Backspace to Reset
          </div>
        </div>
      )}

      {/* Bottom Row Telemetry */}
      <div className="fixed inset-x-0 bottom-0 p-3 sm:p-5 flex items-end justify-between gap-4">
        {/* Bottom-Left: Drift Counter & Dynamic Callouts */}
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {hud.drafting && (
              <span className="px-2.5 py-1 bg-[#22e3d2]/22 border border-[#22e3d2] font-display text-[11px] font-bold tracking-widest text-[#22e3d2] uppercase">
                Slipstream
              </span>
            )}
            {hud.airborne && (
              <span className="px-2.5 py-1 bg-[#ff9f38]/25 border border-[#ff9f38] font-display text-[11px] font-bold tracking-widest text-[#ff9f38] uppercase">
                Airborne
              </span>
            )}
            {hud.reversing && (
              <span className="px-2.5 py-1 bg-white/15 border border-white/40 font-display text-[11px] font-bold tracking-widest text-white uppercase">
                Reverse
              </span>
            )}
            {hud.offTrack && (
              <span className="px-2.5 py-1 bg-amber-600/25 border border-amber-400 font-display text-[11px] font-bold tracking-widest text-amber-300 uppercase">
                Off Track
              </span>
            )}
          </div>

          <div className="bg-[#060f1d]/84 border border-white/12 px-4 py-2.5 min-w-[175px]">
            <div className="flex items-center justify-between gap-4">
              <span className="text-[10px] font-display tracking-[0.18em] uppercase text-slate-400">
                Drift Score
              </span>
              <span className="font-mono-num text-sm font-bold text-white">
                {hud.driftScore.toLocaleString()}
              </span>
            </div>
            {hud.driftChain > 10 && (
              <div className="font-mono-num text-base font-bold text-[#ff9f38] mt-0.5">
                +{hud.driftChain.toLocaleString()} ACTIVE
              </div>
            )}
            {!isMp && (
              <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between gap-3">
                <span className="text-[10px] font-display tracking-wider uppercase text-slate-400">
                  Condition
                </span>
                <span
                  className={`font-mono-num text-[11px] font-bold ${
                    condPct < 65 ? 'text-rose-400' : 'text-[#22e3d2]'
                  }`}
                >
                  {condPct}%
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Bottom-Right: Speedometer, Gear, RPM & Nitro */}
        <div className="bg-[#060f1d]/86 border border-white/12 px-4 py-3 min-w-[215px] space-y-2">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="font-mono-num text-4xl sm:text-5xl font-bold leading-none text-white">
                {String(hud.speedKmh).padStart(3, '0')}
              </div>
              <div className="text-[10px] font-display tracking-[0.22em] text-slate-400 uppercase mt-1">
                KM / H
              </div>
            </div>

            <div className="w-11 h-11 bg-white/6 border border-white/20 flex items-center justify-center font-display font-bold text-2xl text-[#22e3d2]">
              {hud.gear}
            </div>
          </div>

          {/* RPM Bar */}
          <div>
            <div className="h-1.5 bg-white/10 overflow-hidden">
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${Math.round(hud.rpmRatio * 100)}%`,
                  backgroundColor: hud.rpmRatio > 0.85 ? '#ff3b5c' : '#22e3d2',
                }}
              />
            </div>
          </div>

          {/* Nitro Bar */}
          <div>
            <div className="flex justify-between text-[10px] font-display tracking-[0.16em] uppercase mb-1">
              <span className="text-[#22e3d2]">Nitro [Shift]</span>
              <span className="font-mono-num text-slate-300">{Math.round(nitroPct)}%</span>
            </div>
            <div className="h-2 bg-white/10 overflow-hidden">
              <div
                className={`h-full transition-all duration-75 ${
                  hud.nitroActive ? 'bg-white' : 'bg-[#22e3d2]'
                }`}
                style={{ width: `${nitroPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Touch Controls for Touch / Narrow Screens */}
      <div className="fixed inset-x-0 bottom-28 px-4 flex md:hidden justify-between items-end pointer-events-none">
        <div className="flex gap-2 pointer-events-auto">
          <button
            {...touchHandlers('left')}
            className="w-14 h-14 bg-[#07111f]/85 border border-white/20 text-white font-display font-bold text-lg active:bg-[#22e3d2] active:text-[#04121b]"
          >
            ◀
          </button>
          <button
            {...touchHandlers('right')}
            className="w-14 h-14 bg-[#07111f]/85 border border-white/20 text-white font-display font-bold text-lg active:bg-[#22e3d2] active:text-[#04121b]"
          >
            ▶
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 pointer-events-auto">
          <button
            {...touchHandlers('drift')}
            className="px-3 py-2.5 bg-[#07111f]/85 border border-white/20 text-xs font-display font-bold uppercase text-white active:bg-[#ff9f38] active:text-[#04121b]"
          >
            Drift
          </button>
          <button
            {...touchHandlers('nitro')}
            className="px-3 py-2.5 bg-[#07111f]/85 border border-[#22e3d2]/50 text-xs font-display font-bold uppercase text-[#22e3d2] active:bg-[#22e3d2] active:text-[#04121b]"
          >
            Nitro
          </button>
          <button
            {...touchHandlers('brake')}
            className="px-3 py-3 bg-[#07111f]/85 border border-rose-400/50 text-xs font-display font-bold uppercase text-rose-300 active:bg-rose-500 active:text-white"
          >
            Brk/Rev
          </button>
          <button
            {...touchHandlers('gas')}
            className="px-3 py-3 bg-[#22e3d2]/25 border border-[#22e3d2] text-xs font-display font-bold uppercase text-white active:bg-[#22e3d2] active:text-[#04121b]"
          >
            Gas
          </button>
        </div>
      </div>

      {/* Pause / Multiplayer Room Menu Overlay */}
      {hud.paused && (
        <div className="fixed inset-0 z-30 bg-[#050c17]/86 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-sm bg-[#091526] border border-white/15 p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold uppercase tracking-wider text-white text-center">
              {isMp ? `Online Room ${mpRoomCode || ''}` : 'Race Paused'}
            </h2>
            <div className="text-xs text-slate-400 text-center">
              {isMp
                ? 'Live race continues online while this menu is open.'
                : 'WASD / Arrows Drive · S / Down Reverse · Space Drift · Shift Nitro · Backspace Reset'}
            </div>
            <div className="space-y-2.5 pt-2">
              <button
                onClick={onPauseToggle}
                className="w-full py-3 bg-[#22e3d2] hover:bg-[#4df3e5] text-[#04121b] font-display font-bold text-xs tracking-[0.18em] uppercase cursor-pointer flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" />
                {isMp ? 'Resume Driving' : 'Resume Race'}
              </button>
              {isMp ? (
                <>
                  {onResetCar && (
                    <button
                      onClick={() => {
                        onResetCar();
                        onPauseToggle();
                      }}
                      className="w-full py-3 bg-white/8 hover:bg-white/14 border border-white/15 text-white font-display font-semibold text-xs tracking-[0.16em] uppercase cursor-pointer flex items-center justify-center gap-2"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Reset Car to Track
                    </button>
                  )}
                  {isMpHost && onBackToRoomLobby && (
                    <button
                      onClick={onBackToRoomLobby}
                      className="w-full py-3 bg-[#ff9f38]/15 hover:bg-[#ff9f38]/25 border border-[#ff9f38]/50 text-[#ff9f38] font-display font-semibold text-xs tracking-[0.16em] uppercase cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Users className="w-4 h-4" />
                      Back to Room Lobby
                    </button>
                  )}
                  <button
                    onClick={onQuitRoom || onExitToMenu}
                    className="w-full py-3 bg-rose-500/15 hover:bg-rose-500/28 border border-rose-400/50 text-rose-200 font-display font-semibold text-xs tracking-[0.16em] uppercase cursor-pointer flex items-center justify-center gap-2"
                  >
                    <LogOut className="w-4 h-4" />
                    Quit Room & Exit
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={onRestart}
                    className="w-full py-3 bg-white/8 hover:bg-white/14 border border-white/15 text-white font-display font-semibold text-xs tracking-[0.16em] uppercase cursor-pointer flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Restart Event
                  </button>
                  <button
                    onClick={onExitToMenu}
                    className="w-full py-3 bg-white/5 hover:bg-rose-500/20 border border-white/15 text-slate-200 font-display font-semibold text-xs tracking-[0.16em] uppercase cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Home className="w-4 h-4" />
                    Return to Hub
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
