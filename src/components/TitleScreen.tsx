import React from 'react';
import { Award, Flag, Gauge, Trophy, Users, Wrench } from 'lucide-react';
import { CARS, formatLapTime, TRACKS } from '../game/data';
import type { CareerProfile, ScreenView, TrackId } from '../game/types';

interface TitleScreenProps {
  trackId: TrackId;
  reverse: boolean;
  carIndex: number;
  career: CareerProfile;
  onPlayNow: () => void;
  onNavigate: (view: ScreenView) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  trackId,
  reverse,
  carIndex,
  career,
  onPlayNow,
  onNavigate,
}) => {
  const track = TRACKS[trackId];
  const car = CARS[carIndex];
  const bestLap = career.records[trackId]?.bestLap;

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-12 pointer-events-none">
      {/* Asymmetric directional edge gradient so central 3D car & track stay open */}
      <div
        className="fixed inset-0 -z-10 pointer-events-none"
        style={{
          background:
            'linear-gradient(102deg, rgba(5,11,20,0.88) 0%, rgba(5,11,20,0.46) 44%, rgba(5,11,20,0.12) 78%, rgba(5,11,20,0.42) 100%)',
        }}
      />

      {/* Header Telemetry Line */}
      <div className="flex items-center justify-between gap-4 pointer-events-auto">
        <div className="flex items-center gap-4">
          <div className="w-1.5 h-8 bg-[#22e3d2]" />
          <div>
            <div className="font-display text-xs tracking-[0.26em] text-[#22e3d2] uppercase font-bold">
              ARCADE MOTORSPORT SERIES
            </div>
            <div className="text-xs text-slate-300/80 font-mono-num">
              {career.driverName.toUpperCase()} · {Math.round(career.credits).toLocaleString()} CR
            </div>
          </div>
        </div>

        <button
          onClick={() => onNavigate('career')}
          className="flex items-center gap-2 px-4 py-2 bg-[#081322]/85 border border-white/15 hover:border-[#22e3d2]/60 text-xs font-display tracking-widest uppercase text-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Trophy className="w-3.5 h-3.5 text-[#ff9f38]" />
          Driver Career
        </button>
      </div>

      {/* Hero Title Block */}
      <div className="max-w-xl my-auto pointer-events-auto">
        <p className="font-display text-xs tracking-[0.32em] text-[#ff9f38] font-bold uppercase mb-2">
          {track.name} {reverse ? '· REVERSE' : ''}
        </p>
        <h1 className="font-display text-5xl sm:text-7xl font-bold italic tracking-tight leading-[0.94] text-white uppercase drop-shadow-lg">
          COASTLINE
          <span className="text-[#22e3d2] ml-2">GP</span>
        </h1>
        <p className="mt-4 text-sm sm:text-base text-slate-300 max-w-md leading-relaxed">
          Precision drift physics, four elevated circuits, {CARS.length} customizable machines, Season Pass unlocks, ghost time trials, and live multiplayer rooms.
        </p>

        {/* Quick Current Setup Readout */}
        <div className="mt-6 grid grid-cols-3 gap-3 max-w-md border-t border-b border-white/15 py-3">
          <div>
            <div className="text-[10px] tracking-[0.18em] text-slate-400 uppercase">Selected Car</div>
            <div className="font-display font-bold text-sm text-white truncate">{car.name}</div>
          </div>
          <div>
            <div className="text-[10px] tracking-[0.18em] text-slate-400 uppercase">Circuit</div>
            <div className="font-display font-bold text-sm text-[#22e3d2] truncate">{track.name}</div>
          </div>
          <div>
            <div className="text-[10px] tracking-[0.18em] text-slate-400 uppercase">Track Record</div>
            <div className="font-mono-num font-bold text-sm text-white">
              {bestLap ? formatLapTime(bestLap) : '--:--.--'}
            </div>
          </div>
        </div>

        {/* Action Cluster */}
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            onClick={onPlayNow}
            className="px-7 py-3.5 bg-[#22e3d2] hover:bg-[#49f3e4] text-[#04121b] font-display font-bold text-sm tracking-[0.18em] uppercase transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2.5"
          >
            <Flag className="w-4 h-4" />
            Quick Race
          </button>

          <button
            onClick={() => onNavigate('race')}
            className="px-5 py-3.5 bg-[#0a1628]/90 hover:bg-[#10233d] border border-white/20 hover:border-[#22e3d2]/70 text-white font-display font-semibold text-sm tracking-[0.15em] uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2"
          >
            <Gauge className="w-4 h-4 text-[#22e3d2]" />
            Events & Tracks
          </button>
        </div>
      </div>

      {/* Bottom Mode Shortcut Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4 pointer-events-auto">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => onNavigate('garage')}
            className="px-4 py-2 bg-[#081322]/85 hover:bg-[#102238] border border-white/12 text-xs font-display tracking-widest uppercase text-slate-200 flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Gauge className="w-3.5 h-3.5 text-[#22e3d2]" />
            Garage Showroom
          </button>
          <button
            onClick={() => onNavigate('workshop')}
            className="px-4 py-2 bg-[#081322]/85 hover:bg-[#102238] border border-white/12 text-xs font-display tracking-widest uppercase text-slate-200 flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Wrench className="w-3.5 h-3.5 text-[#ff9f38]" />
            Workshop & Tuning
          </button>
          <button
            onClick={() => onNavigate('season')}
            className="px-4 py-2 bg-[#081322]/85 hover:bg-[#102238] border border-white/12 text-xs font-display tracking-widest uppercase text-slate-200 flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Award className="w-3.5 h-3.5 text-[#ff9f38]" />
            Season Pass
          </button>
          <button
            onClick={() => onNavigate('multiplayer')}
            className="px-4 py-2 bg-[#081322]/85 hover:bg-[#102238] border border-white/12 text-xs font-display tracking-widest uppercase text-slate-200 flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Users className="w-3.5 h-3.5 text-[#22e3d2]" />
            Multiplayer Rooms
          </button>
        </div>

        <div className="text-xs text-slate-400 font-mono-num hidden sm:block">
          WASD / ARROWS DRIVE · SPACE DRIFT · SHIFT NITRO · C CAMERA
        </div>
      </div>
    </div>
  );
};
