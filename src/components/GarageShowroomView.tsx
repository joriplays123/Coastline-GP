import React, { useRef } from 'react';
import { Award, Lock, RotateCw, ShieldAlert, Wrench, Flag } from 'lucide-react';
import {
  CARS,
  computeTunedSpec,
  defaultTuneMap,
  driverLevel,
  repairCost,
} from '../game/data';
import type { CareerProfile, TuneMap } from '../game/types';

interface GarageShowroomViewProps {
  selectedCar: number;
  ownedCars: Record<number, boolean>;
  tunes: Record<number, TuneMap>;
  damageMap: Record<number, number>;
  career: CareerProfile;
  onSelectCar: (index: number) => void;
  onUnlockCar: (index: number) => void;
  onRepairCar: (index: number) => void;
  onOpenWorkshop: () => void;
  onOpenSeasonPass: () => void;
  onRaceCar: () => void;
  onShowroomDrag: (dx: number) => void;
  onShowroomZoom: (dy: number) => void;
  onShowroomPreset: (preset: 'angle' | 'front' | 'side' | 'rear' | 'auto') => void;
}

export const GarageShowroomView: React.FC<GarageShowroomViewProps> = ({
  selectedCar,
  ownedCars,
  tunes,
  damageMap,
  career,
  onSelectCar,
  onUnlockCar,
  onRepairCar,
  onOpenWorkshop,
  onOpenSeasonPass,
  onRaceCar,
  onShowroomDrag,
  onShowroomZoom,
  onShowroomPreset,
}) => {
  const dragX = useRef<number | null>(null);
  const car = CARS[selectedCar];
  const isOwned = !!ownedCars[selectedCar];
  const tune = tunes[selectedCar] || defaultTuneMap();
  const spec = computeTunedSpec(car, tune);
  const dmg = Math.round(damageMap[selectedCar] || 0);
  const repCost = repairCost(dmg);
  const lvl = driverLevel(career.xp);
  const carReqLvl = car.unlockLevel || 1;
  const carCost = car.unlockCost || 0;
  const canUnlockSelected = !isOwned && !car.passTier && lvl >= carReqLvl && career.credits >= carCost;

  const statRows: [string, number, number][] = [
    ['Top Speed', Math.round(spec.max * 3.1), 330],
    ['Acceleration', Math.round(spec.acc * 2.1), 115],
    ['Handling', Math.round(spec.grip * 10 + spec.steer * 12), 130],
    ['Drift Control', Math.round(car.st[3] * 20), 100],
  ];

  return (
    <div className="fixed inset-x-0 top-14 bottom-0 z-20 pointer-events-none flex flex-col lg:flex-row justify-between p-4 sm:p-5 gap-4">
      {/* Left Rail: 12-Vehicle Catalog */}
      <aside className="w-full lg:w-80 bg-[#07111f]/90 border border-white/12 p-3.5 flex flex-col gap-3 pointer-events-auto max-h-[38vh] lg:max-h-full">
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <h2 className="font-display text-sm font-bold tracking-[0.18em] uppercase text-white">
            Vehicle Fleet ({Object.values(ownedCars).filter(Boolean).length}/{CARS.length})
          </h2>
          <span className="font-mono-num text-xs text-[#ff9f38]">
            {Math.round(career.credits).toLocaleString()} CR
          </span>
        </div>

        <div className="overflow-y-auto cgp-scroll space-y-1.5 pr-1 flex-1">
          {CARS.map((c, idx) => {
            const owned = !!ownedCars[idx];
            const active = idx === selectedCar;
            const reqLvl = c.unlockLevel || 1;
            const cost = c.unlockCost || 0;
            const canUnlock = lvl >= reqLvl && career.credits >= cost;

            return (
              <div
                key={c.id}
                onClick={() => onSelectCar(idx)}
                className={`p-2.5 border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#22e3d2]/14 border-[#22e3d2]'
                    : 'bg-white/[0.03] border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-display font-bold text-sm text-white uppercase">
                      {c.name}
                    </div>
                    <div className="text-[11px] text-slate-400">{c.tag}</div>
                  </div>
                  {owned ? (
                    <span className="text-[10px] font-mono-num text-[#22e3d2] uppercase">
                      {active ? 'ACTIVE' : 'OWNED'}
                    </span>
                  ) : c.passTier ? (
                    <span className="px-2 py-1 text-[10px] font-display font-bold tracking-wider uppercase bg-[#ff9f38]/15 border border-[#ff9f38]/50 text-[#ff9f38] flex items-center gap-1 shrink-0">
                      <Award className="w-3 h-3" />
                      T{c.passTier} {c.passPro ? 'PRO' : 'PASS'}
                    </span>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onUnlockCar(idx);
                      }}
                      disabled={!canUnlock}
                      className={`px-2.5 py-1 text-[10px] font-display font-bold tracking-wider uppercase flex items-center gap-1 cursor-pointer disabled:opacity-45 shrink-0 ${
                        canUnlock
                          ? 'bg-[#ff9f38] text-[#07111f]'
                          : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      <Lock className="w-3 h-3" />
                      {lvl < reqLvl ? `LVL ${reqLvl}` : `${cost} CR`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </aside>

      {/* Center Interactive Showroom Orbit Capture Area */}
      <div
        className="flex-1 min-h-[160px] pointer-events-auto cursor-grab active:cursor-grabbing flex flex-col justify-end items-center pb-2"
        onPointerDown={(e) => {
          dragX.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (dragX.current === null) return;
          const dx = e.clientX - dragX.current;
          dragX.current = e.clientX;
          onShowroomDrag(dx);
        }}
        onPointerUp={() => {
          dragX.current = null;
        }}
        onPointerCancel={() => {
          dragX.current = null;
        }}
        onWheel={(e) => onShowroomZoom(e.deltaY)}
      >
        <div className="flex flex-wrap items-center gap-1.5 bg-[#07111f]/88 border border-white/12 p-1.5">
          {(
            [
              ['angle', '3/4'],
              ['front', 'Front'],
              ['side', 'Side'],
              ['rear', 'Rear'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => onShowroomPreset(id)}
              className="px-2.5 py-1 text-[11px] font-display font-semibold tracking-wider uppercase text-slate-200 hover:bg-white/10 cursor-pointer"
            >
              {label}
            </button>
          ))}
          <button
            onClick={() => onShowroomPreset('auto')}
            className="px-2.5 py-1 text-[11px] font-display font-semibold tracking-wider uppercase text-[#22e3d2] hover:bg-[#22e3d2]/12 cursor-pointer flex items-center gap-1"
          >
            <RotateCw className="w-3 h-3" />
            Spin
          </button>
        </div>
      </div>

      {/* Right Rail: Vehicle Specs, Condition & Actions */}
      <aside className="w-full lg:w-80 bg-[#07111f]/90 border border-white/12 p-4 flex flex-col justify-between gap-4 pointer-events-auto">
        <div className="space-y-4">
          <div>
            <div className="text-[10px] font-display font-bold tracking-[0.2em] text-[#22e3d2] uppercase">
              {car.tag}
            </div>
            <h3 className="font-display text-2xl font-bold text-white uppercase">{car.name}</h3>
          </div>

          <div className="space-y-2.5">
            {statRows.map(([label, val, max]) => (
              <div key={label}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">{label}</span>
                  <span className="font-mono-num text-white font-semibold">{val}</span>
                </div>
                <div className="h-1.5 bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#22e3d2]"
                    style={{ width: `${Math.min(100, (val / max) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Condition / Repair */}
          {isOwned ? (
            <div className="p-3 bg-white/[0.03] border border-white/10 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 flex items-center gap-1.5">
                  <ShieldAlert className={`w-3.5 h-3.5 ${dmg > 0 ? 'text-[#ff9f38]' : 'text-[#22e3d2]'}`} />
                  Chassis Integrity
                </span>
                <span className="font-mono-num font-bold text-white">{100 - dmg}%</span>
              </div>
              <div className="h-1.5 bg-white/10 overflow-hidden">
                <div
                  className={`h-full ${dmg > 35 ? 'bg-rose-500' : dmg > 0 ? 'bg-[#ff9f38]' : 'bg-[#22e3d2]'}`}
                  style={{ width: `${100 - dmg}%` }}
                />
              </div>
              {dmg > 0 && (
                <button
                  onClick={() => onRepairCar(selectedCar)}
                  disabled={career.credits < repCost}
                  className="w-full py-1.5 bg-[#ff9f38] hover:bg-[#ffb35c] text-[#07111f] font-display font-bold text-[11px] tracking-wider uppercase cursor-pointer disabled:opacity-45"
                >
                  Repair Chassis ({repCost} CR)
                </button>
              )}
            </div>
          ) : (
            <div className="p-3 bg-[#ff9f38]/10 border border-[#ff9f38]/40 text-xs text-slate-200 space-y-1">
              <div className="font-display font-bold uppercase text-[#ff9f38]">
                {car.passTier
                  ? `Season Pass · Tier ${car.passTier} (${car.passPro ? 'Pro Track' : 'Free Track'})`
                  : `Garage Unlock · Level ${carReqLvl}`}
              </div>
              <div className="text-slate-300">
                {car.passTier
                  ? 'Earn Season XP in races and claim this machine inside Season Pass.'
                  : `Requires Driver Level ${carReqLvl} and ${carCost.toLocaleString()} CR.`}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-2">
          {isOwned ? (
            <>
              <button
                onClick={onOpenWorkshop}
                className="w-full py-2.5 bg-white/8 hover:bg-white/14 border border-white/15 text-white font-display font-semibold text-xs tracking-[0.16em] uppercase cursor-pointer flex items-center justify-center gap-2"
              >
                <Wrench className="w-3.5 h-3.5 text-[#ff9f38]" />
                Customize & Tune
              </button>
              <button
                onClick={onRaceCar}
                className="w-full py-3 bg-[#22e3d2] hover:bg-[#49f3e4] text-[#04121b] font-display font-bold text-xs tracking-[0.18em] uppercase cursor-pointer flex items-center justify-center gap-2"
              >
                <Flag className="w-3.5 h-3.5" />
                Drive This Car
              </button>
            </>
          ) : car.passTier ? (
            <button
              onClick={onOpenSeasonPass}
              className="w-full py-3 bg-[#ff9f38] hover:bg-[#ffb561] text-[#07111f] font-display font-bold text-xs tracking-[0.18em] uppercase cursor-pointer flex items-center justify-center gap-2"
            >
              <Award className="w-4 h-4" />
              Open Season Pass
            </button>
          ) : (
            <button
              onClick={() => onUnlockCar(selectedCar)}
              disabled={!canUnlockSelected}
              className="w-full py-3 bg-[#ff9f38] hover:bg-[#ffb561] text-[#07111f] font-display font-bold text-xs tracking-[0.18em] uppercase cursor-pointer disabled:opacity-45 flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              {lvl < carReqLvl ? `Requires Level ${carReqLvl}` : `Unlock (${carCost.toLocaleString()} CR)`}
            </button>
          )}
        </div>
      </aside>
    </div>
  );
};
