import React from 'react';
import { Flag, Volume2, VolumeX } from 'lucide-react';
import { driverLevel, driverLevelProgress } from '../game/data';
import type { CareerProfile, ScreenView } from '../game/types';

interface TopNavProps {
  activeView: ScreenView;
  career: CareerProfile;
  muted: boolean;
  unclaimedPassCount?: number;
  onNavigate: (v: ScreenView) => void;
  onToggleMute: () => void;
  onLaunchRace: () => void;
}

const NAV_ITEMS: { id: ScreenView; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'race', label: 'Race Center' },
  { id: 'garage', label: 'Garage' },
  { id: 'workshop', label: 'Workshop' },
  { id: 'season', label: 'Season Pass' },
  { id: 'multiplayer', label: 'Multiplayer' },
  { id: 'career', label: 'Career' },
];

export const TopNav: React.FC<TopNavProps> = ({
  activeView,
  career,
  muted,
  unclaimedPassCount = 0,
  onNavigate,
  onToggleMute,
  onLaunchRace,
}) => {
  const lvl = driverLevel(career.xp);
  const lvlProg = Math.round(driverLevelProgress(career.xp) * 100);

  return (
    <header className="fixed top-0 inset-x-0 z-30 bg-[#060e1a]/92 border-b border-white/12 px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
      <div className="flex items-center gap-4 min-w-0">
        <button
          onClick={() => onNavigate('home')}
          className="font-display font-bold italic text-lg tracking-wider text-white uppercase whitespace-nowrap shrink-0 cursor-pointer"
        >
          COASTLINE <span className="text-[#22e3d2]">GP</span>
        </button>

        <nav className="flex items-center gap-1 overflow-x-auto cgp-scroll py-1">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`px-3 py-1.5 text-xs font-display font-semibold tracking-[0.14em] uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0 border flex items-center gap-1.5 ${
                  active
                    ? 'bg-[#22e3d2]/15 border-[#22e3d2] text-[#22e3d2]'
                    : 'bg-transparent border-transparent text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                {item.label}
                {item.id === 'season' && unclaimedPassCount > 0 && (
                  <span className="px-1.5 py-0.2 bg-[#ff9f38] text-[#07111f] text-[10px] font-mono-num font-bold leading-tight">
                    {unclaimedPassCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <div className="hidden md:flex items-center gap-2.5 pr-2 border-r border-white/12">
          <div className="text-right">
            <div className="text-[11px] font-display font-bold text-slate-200 tracking-wider">
              LVL {String(lvl).padStart(2, '0')}
            </div>
            <div className="w-16 h-1 bg-white/10 overflow-hidden mt-0.5">
              <div className="h-full bg-[#22e3d2]" style={{ width: `${lvlProg}%` }} />
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] tracking-widest text-slate-400 uppercase">Credits</div>
            <div className="font-mono-num text-xs font-bold text-[#ff9f38]">
              {Math.round(career.credits).toLocaleString()} CR
            </div>
          </div>
        </div>

        <button
          onClick={onToggleMute}
          title={muted ? 'Unmute Audio [M]' : 'Mute Audio [M]'}
          className="p-2 bg-white/5 hover:bg-white/10 border border-white/12 text-slate-200 cursor-pointer shrink-0"
        >
          {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-[#22e3d2]" />}
        </button>

        <button
          onClick={onLaunchRace}
          className="px-4 py-2 bg-[#22e3d2] hover:bg-[#49f3e4] text-[#04121b] font-display font-bold text-xs tracking-[0.16em] uppercase cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5"
        >
          <Flag className="w-3.5 h-3.5" />
          Start Race
        </button>
      </div>
    </header>
  );
};
