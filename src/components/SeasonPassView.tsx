import React, { useEffect, useMemo, useState } from 'react';
import { Award, Check, Crown, Eye, Lock, Sparkles } from 'lucide-react';
import { renderBatchCarThumbnails } from '../game/carThumbnails';
import {
  CARS,
  SEASON_PASS_NAME,
  SEASON_PASS_TIERS,
  SEASON_PRO_COST,
  SEASON_XP_PER_TIER,
} from '../game/data';
import type { CareerProfile, SeasonPassReward, SeasonPassState } from '../game/types';

interface SeasonPassViewProps {
  seasonPass: SeasonPassState;
  career: CareerProfile;
  ownedCars: Record<number, boolean>;
  onUnlockPro: () => void;
  onClaimReward: (tier: number, track: 'free' | 'pro') => void;
  onClaimAll: () => void;
  onInspectCar: (carIndex: number) => void;
}

export const SeasonPassView: React.FC<SeasonPassViewProps> = ({
  seasonPass,
  career,
  ownedCars,
  onUnlockPro,
  onClaimReward,
  onClaimAll,
  onInspectCar,
}) => {
  const maxTier = SEASON_PASS_TIERS.length;
  const unlockedTier = Math.min(maxTier, 1 + Math.floor(seasonPass.xp / SEASON_XP_PER_TIER));
  const isMaxTier = unlockedTier >= maxTier;
  const tierXp = isMaxTier ? SEASON_XP_PER_TIER : seasonPass.xp % SEASON_XP_PER_TIER;
  const tierPct = Math.min(100, Math.round((tierXp / SEASON_XP_PER_TIER) * 100));

  let claimableCount = 0;
  for (const t of SEASON_PASS_TIERS) {
    if (t.tier <= unlockedTier) {
      if (!seasonPass.claimedFree[t.tier]) claimableCount++;
      if (seasonPass.proUnlocked && !seasonPass.claimedPro[t.tier]) claimableCount++;
    }
  }

  const featuredCars = useMemo(() => CARS.filter((c) => typeof c.passTier === 'number'), []);
  const [carThumbs, setCarThumbs] = useState<Record<number, string>>({});

  useEffect(() => {
    const ids = featuredCars.map((c) => c.id);
    setCarThumbs(renderBatchCarThumbnails(ids));
  }, [featuredCars]);

  const renderRewardCell = (
    tierNum: number,
    track: 'free' | 'pro',
    reward: SeasonPassReward,
    claimed: boolean,
    lockedByTier: boolean,
    lockedByPro: boolean
  ) => {
    const canClaim = !lockedByTier && !lockedByPro && !claimed;
    const isCar = reward.type === 'car' && typeof reward.carIndex === 'number';
    const carSpec = isCar ? CARS[reward.carIndex!] : null;
    const carThumb = isCar ? carThumbs[reward.carIndex!] : undefined;

    return (
      <div
        className={`p-3 border flex flex-col justify-between gap-2.5 ${
          claimed
            ? 'bg-white/[0.02] border-white/10 opacity-75'
            : canClaim
              ? track === 'pro'
                ? 'bg-[#ff9f38]/12 border-[#ff9f38]'
                : 'bg-[#22e3d2]/12 border-[#22e3d2]'
              : 'bg-white/[0.03] border-white/10'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div
              className={`text-[10px] font-display font-bold tracking-[0.18em] uppercase ${
                track === 'pro' ? 'text-[#ff9f38]' : 'text-[#22e3d2]'
              }`}
            >
              {track === 'pro' ? 'Pro Track' : 'Free Track'}
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <div className="font-display font-bold text-sm text-white uppercase truncate">
                {reward.label}
              </div>
              {carThumb && (
                <img
                  src={carThumb}
                  alt={reward.label}
                  className="w-16 h-9 object-contain shrink-0 drop-shadow-[0_3px_8px_rgba(34,227,210,0.22)]"
                />
              )}
            </div>
            {carSpec && (
              <div className="text-[11px] text-slate-400">
                {carSpec.tag} · Vehicle Unlock
              </div>
            )}
          </div>
          {claimed ? (
            <Check className="w-4 h-4 text-[#22e3d2] shrink-0" />
          ) : lockedByPro || lockedByTier ? (
            <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          ) : (
            <Sparkles
              className={`w-4 h-4 shrink-0 ${
                track === 'pro' ? 'text-[#ff9f38]' : 'text-[#22e3d2]'
              }`}
            />
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {canClaim ? (
            <button
              onClick={() => onClaimReward(tierNum, track)}
              className={`flex-1 py-1.5 text-[11px] font-display font-bold tracking-wider uppercase cursor-pointer ${
                track === 'pro'
                  ? 'bg-[#ff9f38] hover:bg-[#ffb561] text-[#07111f]'
                  : 'bg-[#22e3d2] hover:bg-[#49f3e4] text-[#04121b]'
              }`}
            >
              Claim
            </button>
          ) : claimed ? (
            <div className="flex-1 py-1.5 text-center text-[10px] font-display font-bold tracking-wider uppercase text-slate-400 border border-white/10">
              Claimed
            </div>
          ) : (
            <div className="flex-1 py-1.5 text-center text-[10px] font-display font-bold tracking-wider uppercase text-slate-500 border border-white/8">
              {lockedByPro ? 'Pro Pass Req' : `Unlock Tier ${tierNum}`}
            </div>
          )}

          {isCar && (
            <button
              onClick={() => onInspectCar(reward.carIndex!)}
              title="Inspect in 3D Showroom"
              className="px-2.5 py-1.5 bg-white/8 hover:bg-white/16 border border-white/15 text-slate-200 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-x-0 top-14 bottom-0 z-20 overflow-y-auto cgp-scroll p-4 sm:p-6 md:p-8 bg-[#050c17]/82">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Season Header & Progress */}
        <section className="bg-[#081221]/95 border border-white/12 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[11px] font-display font-bold tracking-[0.22em] text-[#ff9f38] uppercase">
                Battle Pass Progression
              </span>
              {seasonPass.proUnlocked && (
                <span className="px-2.5 py-0.5 bg-[#ff9f38]/20 border border-[#ff9f38] text-[10px] font-display font-bold tracking-widest uppercase text-[#ff9f38] flex items-center gap-1">
                  <Crown className="w-3 h-3" />
                  Pro Pass Active
                </span>
              )}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase text-white tracking-wide">
              {SEASON_PASS_NAME}
            </h2>
            <p className="text-xs text-slate-400">
              Earn Season XP from every Grand Prix, Championship, Time Trial, Drift Challenge, or Multiplayer race to unlock 5 exclusive machines and bonus credits.
            </p>

            <div className="pt-2 max-w-xl">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-display font-bold uppercase tracking-wider text-white tabular-nums">
                  Tier {unlockedTier} / {maxTier}
                </span>
                <span className="font-mono-num text-[#22e3d2]">
                  {isMaxTier
                    ? 'MAX TIER COMPLETE'
                    : `${tierXp} / ${SEASON_XP_PER_TIER} Season XP`}
                </span>
              </div>
              <div className="h-2 bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#22e3d2] transition-all"
                  style={{ width: `${tierPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {claimableCount > 0 && (
              <button
                onClick={onClaimAll}
                className="px-5 py-3 bg-[#22e3d2] hover:bg-[#49f3e4] text-[#04121b] font-display font-bold text-xs tracking-[0.16em] uppercase cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2"
              >
                <Award className="w-4 h-4" />
                Claim All ({claimableCount})
              </button>
            )}

            {!seasonPass.proUnlocked && (
              <button
                onClick={onUnlockPro}
                disabled={career.credits < SEASON_PRO_COST}
                className="px-5 py-3 bg-[#ff9f38] hover:bg-[#ffb561] text-[#07111f] font-display font-bold text-xs tracking-[0.16em] uppercase cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-45 flex items-center gap-2"
              >
                <Crown className="w-4 h-4" />
                Unlock Pro Pass ({SEASON_PRO_COST.toLocaleString()} CR)
              </button>
            )}
          </div>
        </section>

        {/* Exclusive Season Cars Showcase */}
        <section className="space-y-3">
          <h3 className="font-display text-xs font-bold tracking-[0.22em] text-slate-300 uppercase">
            Season Pass Exclusive Machines
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {featuredCars.map((car) => {
              const owned = !!ownedCars[car.id];
              const thumb = carThumbs[car.id];
              return (
                <div
                  key={car.id}
                  className="bg-[#081221]/92 border border-white/12 p-3.5 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[10px] font-display font-bold uppercase tracking-wider">
                      <span className={car.passPro ? 'text-[#ff9f38]' : 'text-[#22e3d2]'}>
                        Tier {car.passTier} · {car.passPro ? 'Pro' : 'Free'}
                      </span>
                      <span className="text-slate-400">
                        {owned ? 'UNLOCKED' : unlockedTier >= (car.passTier || 99) ? 'READY' : 'LOCKED'}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-display font-bold text-base text-white uppercase leading-tight truncate">
                          {car.name}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">{car.tag}</div>
                      </div>
                      {thumb && (
                        <img
                          src={thumb}
                          alt={car.name}
                          className="w-20 h-12 object-contain shrink-0 drop-shadow-[0_4px_10px_rgba(34,227,210,0.22)]"
                        />
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => onInspectCar(car.id)}
                    className="w-full py-1.5 bg-white/8 hover:bg-white/15 border border-white/12 text-[11px] font-display font-semibold tracking-wider uppercase text-slate-100 cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#22e3d2]" />
                    Inspect 3D
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* 15-Tier Progression Track */}
        <section className="space-y-3">
          <h3 className="font-display text-xs font-bold tracking-[0.22em] text-slate-300 uppercase">
            All 15 Tiers · Free & Pro Tracks
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {SEASON_PASS_TIERS.map((entry) => {
              const lockedByTier = entry.tier > unlockedTier;
              const freeClaimed = !!seasonPass.claimedFree[entry.tier];
              const proClaimed = !!seasonPass.claimedPro[entry.tier];

              return (
                <div
                  key={entry.tier}
                  className={`bg-[#081221]/92 border p-3.5 space-y-2.5 ${
                    !lockedByTier ? 'border-[#22e3d2]/45' : 'border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <span className="font-display font-bold text-sm uppercase tracking-wider text-white tabular-nums">
                      Tier {String(entry.tier).padStart(2, '0')}
                    </span>
                    <span
                      className={`text-[10px] font-mono-num uppercase ${
                        lockedByTier ? 'text-slate-500' : 'text-[#22e3d2]'
                      }`}
                    >
                      {lockedByTier
                        ? `${(entry.tier - 1) * SEASON_XP_PER_TIER} XP`
                        : 'UNLOCKED'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {renderRewardCell(
                      entry.tier,
                      'free',
                      entry.free,
                      freeClaimed,
                      lockedByTier,
                      false
                    )}
                    {renderRewardCell(
                      entry.tier,
                      'pro',
                      entry.pro,
                      proClaimed,
                      lockedByTier,
                      !seasonPass.proUnlocked
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
