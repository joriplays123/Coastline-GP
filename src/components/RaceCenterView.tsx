import React from 'react';
import { ArrowLeftRight, CloudRain, Flag, Ghost, Sun, Sunset, Moon } from 'lucide-react';
import {
  DRIFT_CHALLENGE_TARGET,
  formatLapTime,
  TRACK_LIST,
} from '../game/data';
import type {
  CareerProfile,
  GhostRecord,
  LightingPreset,
  RaceMode,
  TrackId,
  WeatherPreset,
} from '../game/types';

interface RaceCenterViewProps {
  trackId: TrackId;
  reverse: boolean;
  lighting: LightingPreset;
  weather: WeatherPreset;
  mode: RaceMode;
  totalLaps: number;
  career: CareerProfile;
  ghostRecord: GhostRecord | null;
  onSelectTrack: (id: TrackId) => void;
  onToggleReverse: () => void;
  onSelectLighting: (l: LightingPreset) => void;
  onSelectWeather: (w: WeatherPreset) => void;
  onSelectMode: (m: RaceMode) => void;
  onSelectLaps: (laps: number) => void;
  onStartRace: () => void;
}

const MODES: { id: RaceMode; title: string; desc: string }[] = [
  { id: 'grandprix', title: 'Grand Prix', desc: '6-car pack racing · slipstream & boost pickups' },
  { id: 'championship', title: 'Championship', desc: '3-round series for cumulative season points' },
  { id: 'timetrial', title: 'Time Trial', desc: 'Solo hotlap against your saved Personal Best Ghost' },
  { id: 'challenge', title: 'Drift Challenge', desc: `Score ${DRIFT_CHALLENGE_TARGET.toLocaleString()} drift pts for +500 CR bonus` },
  { id: 'freedrive', title: 'Free Drive', desc: 'Open track practice with unlimited laps' },
];

function TrackSilhouette({ points }: { points: [number, number][] }) {
  let mnx = 1e9,
    mxx = -1e9,
    mnz = 1e9,
    mxz = -1e9;
  for (const [x, z] of points) {
    mnx = Math.min(mnx, x);
    mxx = Math.max(mxx, x);
    mnz = Math.min(mnz, z);
    mxz = Math.max(mxz, z);
  }
  const w = 120;
  const h = 76;
  const sc = Math.min((w - 18) / (mxx - mnx), (h - 18) / (mxz - mnz));
  const cx = (mnx + mxx) / 2;
  const cz = (mnz + mxz) / 2;
  const poly = points
    .map(([x, z]) => `${((x - cx) * sc + w / 2).toFixed(1)},${((z - cz) * sc + h / 2).toFixed(1)}`)
    .join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-24 h-16 shrink-0">
      <polygon
        points={poly}
        fill="none"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export const RaceCenterView: React.FC<RaceCenterViewProps> = ({
  trackId,
  reverse,
  lighting,
  weather,
  mode,
  totalLaps,
  career,
  ghostRecord,
  onSelectTrack,
  onToggleReverse,
  onSelectLighting,
  onSelectWeather,
  onSelectMode,
  onSelectLaps,
  onStartRace,
}) => {
  const effectiveMode = mode === 'multiplayer' ? 'grandprix' : mode;

  return (
    <div className="fixed inset-x-0 top-14 bottom-0 z-20 overflow-y-auto cgp-scroll p-4 sm:p-6 md:p-8 bg-[#050c17]/75">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: 4 Circuits Selection */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                Select Circuit
              </h2>
              <p className="text-xs text-slate-400">
                Instant live track rebuild · elevation curves, bridges, tunnels, and boost ramps
              </p>
            </div>
            <button
              onClick={onToggleReverse}
              className={`px-3.5 py-2 border text-xs font-display font-bold tracking-widest uppercase flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                reverse
                  ? 'bg-[#ff9f38]/20 border-[#ff9f38] text-[#ff9f38]'
                  : 'bg-[#0b1628] border-white/15 text-slate-200 hover:border-white/35'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              {reverse ? 'Reverse Layout' : 'Standard Layout'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {TRACK_LIST.map((t, idx) => {
              const selected = t.id === trackId;
              const rec = career.records[t.id];
              const isFullRow = TRACK_LIST.length % 2 === 1 && idx === TRACK_LIST.length - 1;
              return (
                <button
                  key={t.id}
                  onClick={() => onSelectTrack(t.id)}
                  className={`text-left p-4 border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                    isFullRow ? 'sm:col-span-2' : ''
                  } ${
                    selected
                      ? 'bg-[#0c1d33]/95 border-[#22e3d2] shadow-[0_0_24px_rgba(34,227,210,0.14)]'
                      : 'bg-[#081221]/90 border-white/12 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-display font-bold tracking-[0.2em] text-[#22e3d2] uppercase">
                        {t.badge}
                      </div>
                      <h3 className="font-display text-lg font-bold text-white uppercase mt-0.5">
                        {t.name}
                      </h3>
                    </div>
                    <div className={selected ? 'text-[#22e3d2]' : 'text-slate-500'}>
                      <TrackSilhouette points={t.points} />
                    </div>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">{t.subtitle}</p>
                  <div className="flex items-center justify-between pt-2 border-t border-white/10 text-[11px] font-mono-num">
                    <span className="text-slate-400">{t.surfaceLabel}</span>
                    <span className="text-slate-200">
                      BEST: {rec?.bestLap ? formatLapTime(rec.bestLap) : '--:--.--'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Environment & Weather Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#081221]/92 border border-white/12 p-4">
            <div>
              <div className="text-[10px] font-display tracking-[0.18em] text-slate-400 uppercase mb-2">
                Time of Day
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['day', 'Day', Sun],
                    ['sunset', 'Sunset', Sunset],
                    ['night', 'Night', Moon],
                  ] as const
                ).map(([id, label, Icon]) => (
                  <button
                    key={id}
                    onClick={() => onSelectLighting(id)}
                    className={`py-2 px-2 border text-[11px] font-display font-semibold uppercase flex flex-col items-center gap-1 cursor-pointer ${
                      lighting === id
                        ? 'bg-[#22e3d2]/15 border-[#22e3d2] text-[#22e3d2]'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-display tracking-[0.18em] text-slate-400 uppercase mb-2">
                Weather
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['clear', 'rain', 'fog'] as const).map((w) => (
                  <button
                    key={w}
                    onClick={() => onSelectWeather(w)}
                    className={`py-2 px-2 border text-[11px] font-display font-semibold uppercase flex flex-col items-center gap-1 cursor-pointer ${
                      weather === w
                        ? 'bg-[#ff9f38]/18 border-[#ff9f38] text-[#ff9f38]'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <CloudRain className="w-3.5 h-3.5" />
                    {w}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-display tracking-[0.18em] text-slate-400 uppercase mb-2">
                Race Distance
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[1, 3, 5].map((laps) => (
                  <button
                    key={laps}
                    onClick={() => onSelectLaps(laps)}
                    disabled={effectiveMode === 'freedrive' || effectiveMode === 'timetrial'}
                    className={`py-2 px-2 border text-xs font-mono-num font-bold uppercase cursor-pointer disabled:opacity-40 ${
                      totalLaps === laps
                        ? 'bg-[#22e3d2]/15 border-[#22e3d2] text-[#22e3d2]'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {laps} {laps === 1 ? 'Lap' : 'Laps'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Right: Event Mode & Launch */}
        <section className="lg:col-span-5 flex flex-col justify-between gap-4 bg-[#081221]/94 border border-white/12 p-5">
          <div className="space-y-3">
            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-white">
              Event Format
            </h2>

            <div className="space-y-2">
              {MODES.map((m) => {
                const active = effectiveMode === m.id;
                return (
                  <button
                    key={m.id}
                    onClick={() => onSelectMode(m.id)}
                    className={`w-full text-left p-3.5 border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#22e3d2]/14 border-[#22e3d2]'
                        : 'bg-white/[0.03] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display font-bold text-sm uppercase tracking-wider text-white">
                        {m.title}
                      </span>
                      {m.id === 'timetrial' && ghostRecord && (
                        <span className="text-[11px] font-mono-num text-[#22e3d2] flex items-center gap-1">
                          <Ghost className="w-3.5 h-3.5" />
                          {formatLapTime(ghostRecord.bestLap)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{m.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            onClick={onStartRace}
            className="w-full py-4 bg-[#22e3d2] hover:bg-[#4df3e5] text-[#04121b] font-display font-bold text-sm tracking-[0.2em] uppercase cursor-pointer flex items-center justify-center gap-2 transition-transform active:scale-[0.99]"
          >
            <Flag className="w-4 h-4" />
            Launch {MODES.find((x) => x.id === effectiveMode)?.title}
          </button>
        </section>
      </div>
    </div>
  );
};
