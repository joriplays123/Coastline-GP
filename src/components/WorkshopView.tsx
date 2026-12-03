import React, { useRef, useState } from 'react';
import { Check, Palette, RotateCw, Save, Trash2, Wrench } from 'lucide-react';
import {
  BODY_KITS,
  CARS,
  computeTunedSpec,
  DECAL_STYLES,
  PAINT_PALETTE,
  RACE_NUMBERS,
  RIM_STYLES,
  SPOILER_STYLES,
  TUNE_PARTS,
  UNDERGLOW_STYLES,
  upgradeCost,
} from '../game/data';
import type {
  CarCustomization,
  CareerProfile,
  SavedDesign,
  TuneMap,
  TunePartId,
} from '../game/types';

interface WorkshopViewProps {
  carIndex: number;
  custom: CarCustomization;
  tune: TuneMap;
  ownedTune: TuneMap;
  savedDesigns: SavedDesign[];
  career: CareerProfile;
  onUpdateCustom: (patch: Partial<CarCustomization>) => void;
  onSaveDesign: (name: string) => void;
  onLoadDesign: (design: SavedDesign) => void;
  onDeleteDesign: (id: string) => void;
  onUpgradeOrEquipPart: (partId: TunePartId, targetLevel: number) => void;
  onShowroomDrag: (dx: number) => void;
  onShowroomZoom: (dy: number) => void;
  onShowroomPreset: (preset: 'angle' | 'front' | 'side' | 'rear' | 'auto') => void;
}

export const WorkshopView: React.FC<WorkshopViewProps> = ({
  carIndex,
  custom,
  tune,
  ownedTune,
  savedDesigns,
  career,
  onUpdateCustom,
  onSaveDesign,
  onLoadDesign,
  onDeleteDesign,
  onUpgradeOrEquipPart,
  onShowroomDrag,
  onShowroomZoom,
  onShowroomPreset,
}) => {
  const [tab, setTab] = useState<'visual' | 'tuning'>('visual');
  const [buildName, setBuildName] = useState('');
  const dragX = useRef<number | null>(null);

  const car = CARS[carIndex];
  const spec = computeTunedSpec(car, tune);

  return (
    <div className="fixed inset-x-0 top-14 bottom-0 z-20 pointer-events-none flex flex-col lg:flex-row justify-between p-4 sm:p-5 gap-4">
      {/* Left Docked Panel: Visual Customizer or Performance Lab */}
      <aside className="w-full lg:w-[400px] bg-[#07111f]/92 border border-white/12 flex flex-col pointer-events-auto max-h-[55vh] lg:max-h-full">
        <div className="p-3.5 border-b border-white/12 flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-display tracking-[0.2em] text-[#22e3d2] uppercase font-bold">
              {car.name}
            </div>
            <h2 className="font-display text-base font-bold text-white uppercase">
              Workshop & Tuning
            </h2>
          </div>

          <div className="flex border border-white/15">
            <button
              onClick={() => setTab('visual')}
              className={`px-3 py-1.5 text-xs font-display font-bold tracking-wider uppercase flex items-center gap-1.5 cursor-pointer ${
                tab === 'visual' ? 'bg-[#22e3d2] text-[#04121b]' : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              Visuals
            </button>
            <button
              onClick={() => setTab('tuning')}
              className={`px-3 py-1.5 text-xs font-display font-bold tracking-wider uppercase flex items-center gap-1.5 cursor-pointer ${
                tab === 'tuning' ? 'bg-[#ff9f38] text-[#04121b]' : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              Perf Lab
            </button>
          </div>
        </div>

        {tab === 'visual' ? (
          <div className="p-4 overflow-y-auto cgp-scroll space-y-4 flex-1">
            {/* Paint Swatches */}
            <div>
              <div className="flex justify-between text-xs mb-2">
                <span className="font-display tracking-wider uppercase text-slate-300">
                  Clearcoat Finish
                </span>
                <span className="text-[#22e3d2] font-medium">
                  {PAINT_PALETTE[custom.paint]?.name}
                </span>
              </div>
              <div className="grid grid-cols-8 gap-1.5">
                {PAINT_PALETTE.map((p, idx) => (
                  <button
                    key={p.css}
                    onClick={() => onUpdateCustom({ paint: idx })}
                    title={p.name}
                    className={`h-8 border-2 cursor-pointer transition-transform ${
                      custom.paint === idx
                        ? 'border-white scale-105'
                        : 'border-white/20 hover:border-white/60'
                    }`}
                    style={{ backgroundColor: p.css }}
                  />
                ))}
              </div>
            </div>

            {/* Aero & Wheels Selectors */}
            {(
              [
                ['Wheels', RIM_STYLES, 'rimStyle', custom.rimStyle],
                ['Rear Wing', SPOILER_STYLES, 'spoilerStyle', custom.spoilerStyle],
                ['Body Kit', BODY_KITS, 'bodyKit', custom.bodyKit],
                ['Livery Stripe', DECAL_STYLES, 'decal', custom.decal],
                ['Underglow', UNDERGLOW_STYLES, 'underglow', custom.underglow],
              ] as const
            ).map(([label, items, key, val]) => (
              <div key={key}>
                <div className="text-xs font-display tracking-wider uppercase text-slate-300 mb-1.5">
                  {label}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {items.map((name, idx) => (
                    <button
                      key={name}
                      onClick={() => onUpdateCustom({ [key]: idx })}
                      className={`py-1.5 px-2 border text-[11px] font-medium truncate cursor-pointer ${
                        val === idx
                          ? 'bg-[#22e3d2]/16 border-[#22e3d2] text-[#22e3d2]'
                          : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </div>
            ))}

            {/* Race Number & Window Tint */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-xs font-display tracking-wider uppercase text-slate-300 mb-1.5">
                  Race Number
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {RACE_NUMBERS.map((num, idx) => (
                    <button
                      key={num}
                      onClick={() => onUpdateCustom({ raceNumber: idx })}
                      className={`py-1 border text-[11px] font-mono-num cursor-pointer ${
                        custom.raceNumber === idx
                          ? 'bg-[#22e3d2]/16 border-[#22e3d2] text-[#22e3d2]'
                          : 'bg-white/[0.03] border-white/10 text-slate-300'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-display tracking-wider uppercase text-slate-300 mb-1.5">
                  Glass Tint & Stance
                </div>
                <button
                  onClick={() => onUpdateCustom({ tint: custom.tint ? 0 : 1 })}
                  className={`w-full py-1.5 border text-xs font-display uppercase tracking-wider mb-2 cursor-pointer ${
                    custom.tint
                      ? 'bg-[#22e3d2]/16 border-[#22e3d2] text-[#22e3d2]'
                      : 'bg-white/[0.03] border-white/10 text-slate-300'
                  }`}
                >
                  {custom.tint ? 'Dark Stealth Tint' : 'Clear Canopy'}
                </button>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400">Ride</span>
                  <input
                    type="range"
                    min={-2}
                    max={2}
                    step={1}
                    value={custom.rideHeight}
                    onChange={(e) => onUpdateCustom({ rideHeight: Number(e.target.value) })}
                    className="cgp-range flex-1"
                  />
                  <span className="font-mono-num text-xs text-white w-5 text-right">
                    {custom.rideHeight > 0 ? `+${custom.rideHeight}` : custom.rideHeight}
                  </span>
                </div>
              </div>
            </div>

            {/* Saved Builds */}
            <div className="pt-3 border-t border-white/10 space-y-2">
              <div className="text-xs font-display tracking-wider uppercase text-slate-300">
                Saved Builds ({savedDesigns.length}/5)
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  maxLength={22}
                  value={buildName}
                  onChange={(e) => setBuildName(e.target.value)}
                  placeholder="Build preset name..."
                  className="flex-1 bg-white/5 border border-white/15 px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#22e3d2]"
                />
                <button
                  onClick={() => {
                    onSaveDesign(buildName.trim() || `Spec ${savedDesigns.length + 1}`);
                    setBuildName('');
                  }}
                  className="px-3 py-1.5 bg-[#22e3d2] text-[#04121b] font-display font-bold text-xs uppercase cursor-pointer flex items-center gap-1"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save
                </button>
              </div>
              {savedDesigns.length > 0 && (
                <div className="space-y-1">
                  {savedDesigns.map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between gap-2 bg-white/[0.03] border border-white/10 px-2.5 py-1.5"
                    >
                      <button
                        onClick={() => onLoadDesign(d)}
                        className="text-xs text-slate-200 hover:text-[#22e3d2] text-left flex-1 truncate cursor-pointer"
                      >
                        {d.name}
                      </button>
                      <button
                        onClick={() => onDeleteDesign(d.id)}
                        className="text-slate-400 hover:text-rose-400 cursor-pointer"
                        title="Delete saved build"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="p-4 overflow-y-auto cgp-scroll space-y-2.5 flex-1">
            {/* Live Spec Summary */}
            <div className="grid grid-cols-3 gap-2 bg-white/[0.03] border border-white/10 p-2.5 text-center">
              <div>
                <div className="text-[10px] text-slate-400 uppercase">Top Speed</div>
                <div className="font-mono-num text-sm font-bold text-white">
                  {Math.round(spec.max * 3.1)} km/h
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 uppercase">Accel</div>
                <div className="font-mono-num text-sm font-bold text-[#22e3d2]">
                  {spec.acc.toFixed(1)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 uppercase">Nitro Cap</div>
                <div className="font-mono-num text-sm font-bold text-[#ff9f38]">
                  {Math.round(spec.nitroCapacity)}
                </div>
              </div>
            </div>

            {TUNE_PARTS.map((part) => {
              const cur = tune[part.id];
              const owned = ownedTune[part.id];
              const nextLvl = Math.min(part.max, cur + 1);
              const needBuy = nextLvl > owned;
              const cost = needBuy ? upgradeCost(cur) : 0;
              const isMax = cur >= part.max;

              return (
                <div
                  key={part.id}
                  className="p-2.5 bg-white/[0.03] border border-white/10 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-display font-bold text-xs text-white uppercase">
                        {part.label}
                      </div>
                      <div className="text-[11px] text-slate-400">{part.desc}</div>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-[#22e3d2] shrink-0">
                      STG {cur}/{part.max}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex gap-1">
                      {[0, 1, 2, 3].map((lvl) => {
                        const unlocked = lvl <= owned;
                        const active = cur === lvl;
                        return (
                          <button
                            key={lvl}
                            disabled={!unlocked}
                            onClick={() => onUpgradeOrEquipPart(part.id, lvl)}
                            className={`px-2 py-0.5 text-[10px] font-mono-num border cursor-pointer disabled:opacity-30 ${
                              active
                                ? 'bg-[#22e3d2] text-[#04121b] border-[#22e3d2] font-bold'
                                : 'bg-white/5 text-slate-300 border-white/12'
                            }`}
                          >
                            {lvl === 0 ? 'STK' : `S${lvl}`}
                          </button>
                        );
                      })}
                    </div>

                    {!isMax ? (
                      <button
                        disabled={needBuy && career.credits < cost}
                        onClick={() => onUpgradeOrEquipPart(part.id, nextLvl)}
                        className="px-2.5 py-1 bg-[#ff9f38] hover:bg-[#ffb561] text-[#07111f] font-display font-bold text-[10px] tracking-wider uppercase cursor-pointer disabled:opacity-40 whitespace-nowrap"
                      >
                        {needBuy ? `Buy S${nextLvl} · ${cost} CR` : `Fit S${nextLvl}`}
                      </button>
                    ) : (
                      <span className="text-[10px] font-display font-bold text-[#22e3d2] uppercase flex items-center gap-1">
                        <Check className="w-3 h-3" /> Maxed
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </aside>

      {/* Center / Right Interactive Showroom Drag Zone */}
      <div
        className="flex-1 pointer-events-auto cursor-grab active:cursor-grabbing flex flex-col justify-end items-center pb-3"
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
        <div className="flex items-center gap-1.5 bg-[#07111f]/88 border border-white/12 p-1.5">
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
    </div>
  );
};
