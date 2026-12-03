import React from 'react';
import { Award, CheckCircle2, Trophy } from 'lucide-react';
import {
  CARS,
  DAILY_CHALLENGES,
  driverLevel,
  driverLevelProgress,
  formatLapTime,
  TRACK_LIST,
  WEEKLY_CHALLENGES,
} from '../game/data';
import type { CareerProfile } from '../game/types';

interface CareerViewProps {
  career: CareerProfile;
  ownedCars: Record<number, boolean>;
  onUpdateDriverName: (name: string) => void;
}

export const CareerView: React.FC<CareerViewProps> = ({
  career,
  ownedCars,
  onUpdateDriverName,
}) => {
  const lvl = driverLevel(career.xp);
  const prog = Math.round(driverLevelProgress(career.xp) * 100);
  const ownedCount = Object.values(ownedCars).filter(Boolean).length;

  const stats: [string, string][] = [
    ['Driver Level', String(lvl).padStart(2, '0')],
    ['Total XP', Math.round(career.xp).toLocaleString()],
    ['Credits', `${Math.round(career.credits).toLocaleString()} CR`],
    ['Races Finished', String(career.races)],
    ['Victories', String(career.wins)],
    ['Podiums', String(career.podiums)],
    ['Career Earnings', `${Math.round(career.earned).toLocaleString()} CR`],
    ['Garage Fleet', `${ownedCount} / ${CARS.length}`],
  ];

  return (
    <div className="fixed inset-x-0 top-14 bottom-0 z-20 overflow-y-auto cgp-scroll p-4 sm:p-6 md:p-8 bg-[#050c17]/78">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Driver Header & Stats Grid */}
        <section className="bg-[#081221]/94 border border-white/12 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-[#22e3d2]/15 border border-[#22e3d2] flex items-center justify-center">
                <Trophy className="w-5 h-5 text-[#22e3d2]" />
              </div>
              <div>
                <div className="text-[10px] font-display tracking-[0.2em] text-slate-400 uppercase">
                  Driver Superlicense
                </div>
                <input
                  type="text"
                  maxLength={16}
                  value={career.driverName}
                  onChange={(e) => onUpdateDriverName(e.target.value)}
                  className="bg-transparent border-b border-white/20 focus:border-[#22e3d2] font-display text-xl font-bold text-white uppercase outline-none"
                />
              </div>
            </div>

            <div className="w-full sm:w-64">
              <div className="flex justify-between text-xs mb-1">
                <span className="font-display font-bold text-white uppercase">Level {lvl}</span>
                <span className="font-mono-num text-[#22e3d2]">{prog}% to LVL {lvl + 1}</span>
              </div>
              <div className="h-2 bg-white/10 overflow-hidden">
                <div className="h-full bg-[#22e3d2]" style={{ width: `${prog}%` }} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {stats.map(([label, value]) => (
              <div key={label} className="bg-white/[0.03] border border-white/10 p-3">
                <div className="text-[10px] font-display tracking-wider uppercase text-slate-400">
                  {label}
                </div>
                <div className="font-mono-num text-lg font-bold text-white mt-0.5">{value}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Daily & Weekly Challenges + Circuit Records */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-6 bg-[#081221]/94 border border-white/12 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-[#ff9f38]" />
              <h3 className="font-display text-lg font-bold uppercase text-white">
                Daily & Weekly Challenges
              </h3>
            </div>

            <div className="space-y-3">
              <div className="text-[10px] font-display tracking-[0.2em] text-[#22e3d2] uppercase">
                Daily Directives
              </div>
              {DAILY_CHALLENGES.map((ch) => {
                const val = Math.min(ch.target, Math.round(career.daily[ch.id] || 0));
                const claimed = !!career.daily.claimed[ch.id];
                return (
                  <div key={ch.id} className="bg-white/[0.03] border border-white/10 p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-white">{ch.label}</span>
                      <span className="font-mono-num text-[#ff9f38] flex items-center gap-1">
                        {claimed && <CheckCircle2 className="w-3.5 h-3.5 text-[#22e3d2]" />}
                        +{ch.reward} CR
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-1.5 bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-[#22e3d2]"
                          style={{ width: `${Math.min(100, (val / ch.target) * 100)}%` }}
                        />
                      </div>
                      <span className="font-mono-num text-[11px] text-slate-300">
                        {val.toLocaleString()}/{ch.target.toLocaleString()}
                      </span>
                    </div>
                  </div>
                );
              })}

              <div className="text-[10px] font-display tracking-[0.2em] text-[#ff9f38] uppercase pt-2">
                Weekly Directives
              </div>
              {WEEKLY_CHALLENGES.map((ch) => {
                const val = Math.min(ch.target, Math.round(career.weekly[ch.id] || 0));
                const claimed = !!career.weekly.claimed[ch.id];
                return (
                  <div key={ch.id} className="bg-white/[0.03] border border-white/10 p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-white">{ch.label}</span>
                      <span className="font-mono-num text-[#ff9f38] flex items-center gap-1">
                        {claimed && <CheckCircle2 className="w-3.5 h-3.5 text-[#22e3d2]" />}
                        +{ch.reward} CR
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-1.5 bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-[#ff9f38]"
                          style={{ width: `${Math.min(100, (val / ch.target) * 100)}%` }}
                        />
                      </div>
                      <span className="font-mono-num text-[11px] text-slate-300">
                        {val.toLocaleString()}/{ch.target.toLocaleString()}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="lg:col-span-6 bg-[#081221]/94 border border-white/12 p-5 space-y-4">
            <h3 className="font-display text-lg font-bold uppercase text-white">
              Official Circuit Records
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/12 text-slate-400 font-display uppercase tracking-wider">
                    <th className="py-2 pr-3">Circuit</th>
                    <th className="py-2 pr-3">Fastest Lap</th>
                    <th className="py-2 pr-3">Best Finish</th>
                    <th className="py-2">Machine</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {TRACK_LIST.map((t) => {
                    const rec = career.records[t.id];
                    return (
                      <tr key={t.id}>
                        <td className="py-3 pr-3 font-display font-bold text-white uppercase">
                          {t.name}
                        </td>
                        <td className="py-3 pr-3 font-mono-num text-[#22e3d2]">
                          {rec?.bestLap ? formatLapTime(rec.bestLap) : '--:--.--'}
                        </td>
                        <td className="py-3 pr-3 font-mono-num text-slate-200">
                          {rec?.bestRace ? formatLapTime(rec.bestRace) : '--:--.--'}
                        </td>
                        <td className="py-3 text-slate-400">{rec?.car || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
