import React from 'react';
import { ArrowRight, Check, Flag, Ghost, Home, LogOut, RotateCcw, Trophy, Users } from 'lucide-react';
import { formatLapTime } from '../game/data';
import type {
  MultiplayerRoomState,
  RaceMode,
  RaceResultEntry,
  RaceRewardSummary,
} from '../game/types';

interface ResultsOverlayProps {
  mode: RaceMode;
  results: RaceResultEntry[];
  rewards: RaceRewardSummary | null;
  newGhostSaved: boolean;
  championshipRound: number;
  championshipRoundsTotal: number;
  mpRoom?: MultiplayerRoomState | null;
  mpId?: string | null;
  onRaceAgain: () => void;
  onNextRound: () => void;
  onReturnHub: () => void;
  onVoteRematch?: () => void;
  onHostRematch?: () => void;
  onBackToRoomLobby?: () => void;
  onQuitRoom?: () => void;
}

export const ResultsOverlay: React.FC<ResultsOverlayProps> = ({
  mode,
  results,
  rewards,
  newGhostSaved,
  championshipRound,
  championshipRoundsTotal,
  mpRoom,
  mpId,
  onRaceAgain,
  onNextRound,
  onReturnHub,
  onVoteRematch,
  onHostRematch,
  onBackToRoomLobby,
  onQuitRoom,
}) => {
  const playerRow = results.find((r) => r.isPlayer);
  const isChamp = mode === 'championship';
  const isMp = mode === 'multiplayer';
  const hasNextRound = isChamp && championshipRound < championshipRoundsTotal;

  const isMpHost = !!(mpRoom && mpId && mpRoom.hostId === mpId);
  const rematchVotes = mpRoom?.rematchVotes || [];
  const hasVotedRematch = !!(mpId && rematchVotes.includes(mpId));
  const totalHumanCount = mpRoom?.members.length || 0;

  const headline =
    mode === 'timetrial'
      ? 'Time Trial Complete'
      : mode === 'challenge'
        ? (playerRow?.driftScore || 0) >= 1800
          ? 'Drift Challenge Cleared'
          : 'Drift Challenge Finished'
        : isChamp && !hasNextRound
          ? 'Championship Complete'
          : `Finished P${playerRow?.rank || 1}`;

  return (
    <div className="fixed inset-0 z-30 bg-[#040a14]/90 flex items-center justify-center p-4 overflow-y-auto cgp-scroll">
      <div className="w-full max-w-4xl bg-[#081221] border border-white/15 p-6 sm:p-8 space-y-6 my-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/12 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-[#22e3d2]/15 border border-[#22e3d2] flex items-center justify-center">
              <Trophy className="w-5 h-5 text-[#22e3d2]" />
            </div>
            <div>
              <div className="text-[10px] font-display tracking-[0.22em] text-[#ff9f38] uppercase font-bold">
                {mode.toUpperCase()}{' '}
                {isChamp
                  ? `· ROUND ${championshipRound}/${championshipRoundsTotal}`
                  : isMp && mpRoom
                    ? `· ROOM ${mpRoom.code}`
                    : ''}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase text-white">
                {headline}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {newGhostSaved && (
              <span className="px-3 py-1 bg-[#22e3d2]/15 border border-[#22e3d2] text-xs font-display font-bold uppercase text-[#22e3d2] flex items-center gap-1.5">
                <Ghost className="w-3.5 h-3.5" />
                New Ghost Saved
              </span>
            )}
            {rewards?.newRecordLap && (
              <span className="px-3 py-1 bg-[#ff9f38]/15 border border-[#ff9f38] text-xs font-display font-bold uppercase text-[#ff9f38]">
                New Track Best Lap
              </span>
            )}
          </div>
        </div>

        {/* Standings Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/12 text-slate-400 font-display uppercase tracking-wider">
                <th className="py-2 pr-3">Pos</th>
                <th className="py-2 pr-3">Driver</th>
                <th className="py-2 pr-3">Machine</th>
                <th className="py-2 pr-3">Time</th>
                <th className="py-2 pr-3">Best Lap</th>
                <th className="py-2 pr-3">Drift</th>
                <th className="py-2 pr-3">Top Speed</th>
                {isChamp && <th className="py-2">Series Pts</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {results.map((r) => (
                <tr
                  key={r.id}
                  className={r.isPlayer ? 'bg-[#22e3d2]/10 font-semibold' : ''}
                >
                  <td className="py-2.5 pr-3 font-display font-bold text-white">
                    P{r.rank}
                  </td>
                  <td className="py-2.5 pr-3 text-white">
                    {r.name} {r.isPlayer ? '(YOU)' : ''}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-300">{r.carName}</td>
                  <td className="py-2.5 pr-3 font-mono-num text-white">
                    {r.finishTime ? formatLapTime(r.finishTime) : 'RUNNING'}
                  </td>
                  <td className="py-2.5 pr-3 font-mono-num text-[#22e3d2]">
                    {r.bestLap ? formatLapTime(r.bestLap) : '--:--.--'}
                  </td>
                  <td className="py-2.5 pr-3 font-mono-num text-slate-200">
                    {r.driftScore.toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-3 font-mono-num text-slate-200">
                    {r.topSpeedKmh} km/h
                  </td>
                  {isChamp && (
                    <td className="py-2.5 font-mono-num text-[#ff9f38] font-bold">
                      {r.champTotalPoints} (+{r.champRoundPoints})
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Career & Season Pass Reward Breakdown */}
        {rewards && (
          <div className="bg-white/[0.03] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-5 text-xs">
              <div>
                <div className="text-slate-400 uppercase font-display text-[10px]">Race Purse</div>
                <div className="font-mono-num text-white font-bold">+{rewards.base} CR</div>
              </div>
              <div>
                <div className="text-slate-400 uppercase font-display text-[10px]">Drift Bonus</div>
                <div className="font-mono-num text-white font-bold">+{rewards.drift} CR</div>
              </div>
              {rewards.pickupsAward > 0 && (
                <div>
                  <div className="text-slate-400 uppercase font-display text-[10px]">Pickups</div>
                  <div className="font-mono-num text-white font-bold">+{rewards.pickupsAward} CR</div>
                </div>
              )}
              {rewards.challengeBonus > 0 && (
                <div>
                  <div className="text-slate-400 uppercase font-display text-[10px]">Challenge</div>
                  <div className="font-mono-num text-[#ff9f38] font-bold">+{rewards.challengeBonus} CR</div>
                </div>
              )}
            </div>

            <div className="text-right">
              <div className="font-display font-bold text-lg text-[#22e3d2] tabular-nums">
                +{rewards.award.toLocaleString()} CR · +{rewards.xpAward} XP · +{rewards.seasonXpAward} Pass XP
              </div>
              {rewards.challengeCleared && rewards.challengeCleared.length > 0 && (
                <div className="text-[11px] text-[#ff9f38]">
                  {rewards.challengeCleared.join(' · ')}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Multiplayer Play Again With Same Players Panel */}
        {isMp && mpRoom && (
          <div className="bg-[#0b182c] border border-[#22e3d2]/35 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-display font-bold tracking-[0.2em] uppercase text-[#22e3d2]">
                  Room {mpRoom.code} · Same Grid Rematch
                </div>
                <div className="text-xs text-slate-300">
                  When all online drivers vote Play Again (or when host launches), everyone races again together.
                </div>
              </div>
              <div className="font-mono-num text-xs font-bold text-[#ff9f38]">
                {rematchVotes.length} / {totalHumanCount} READY
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {mpRoom.members.map((m) => {
                const voted = rematchVotes.includes(m.id);
                return (
                  <div
                    key={m.id}
                    className={`px-3 py-1.5 border text-xs flex items-center gap-1.5 ${
                      voted
                        ? 'bg-[#22e3d2]/15 border-[#22e3d2] text-[#22e3d2]'
                        : 'bg-white/[0.03] border-white/10 text-slate-300'
                    }`}
                  >
                    {voted && <Check className="w-3.5 h-3.5" />}
                    <span>{m.name}{m.id === mpId ? ' (You)' : ''}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          {isMp ? (
            <>
              <button
                onClick={onQuitRoom || onReturnHub}
                className="px-5 py-3 bg-rose-500/15 hover:bg-rose-500/28 border border-rose-400/50 text-rose-200 font-display font-semibold text-xs tracking-[0.16em] uppercase cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <LogOut className="w-4 h-4" />
                Quit Room
              </button>

              {isMpHost && onBackToRoomLobby && (
                <button
                  onClick={onBackToRoomLobby}
                  className="px-5 py-3 bg-white/8 hover:bg-white/14 border border-white/15 text-white font-display font-semibold text-xs tracking-[0.16em] uppercase cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <Users className="w-4 h-4 text-[#ff9f38]" />
                  Room Lobby
                </button>
              )}

              {onVoteRematch && (
                <button
                  onClick={onVoteRematch}
                  className={`px-5 py-3 border font-display font-bold text-xs tracking-[0.16em] uppercase cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0 ${
                    hasVotedRematch
                      ? 'bg-[#ff9f38]/20 border-[#ff9f38] text-[#ff9f38]'
                      : 'bg-[#22e3d2] hover:bg-[#49f3e4] border-[#22e3d2] text-[#04121b]'
                  }`}
                >
                  <RotateCcw className="w-4 h-4" />
                  {hasVotedRematch
                    ? `Voted Ready (${rematchVotes.length}/${totalHumanCount})`
                    : `Play Again (${rematchVotes.length}/${totalHumanCount})`}
                </button>
              )}

              {isMpHost && onHostRematch && (
                <button
                  onClick={onHostRematch}
                  className="px-6 py-3 bg-[#ff9f38] hover:bg-[#ffb561] text-[#07111f] font-display font-bold text-xs tracking-[0.18em] uppercase cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <Flag className="w-4 h-4" />
                  Launch Rematch Now
                </button>
              )}
            </>
          ) : (
            <>
              <button
                onClick={onReturnHub}
                className="px-5 py-3 bg-white/8 hover:bg-white/14 border border-white/15 text-white font-display font-semibold text-xs tracking-[0.16em] uppercase cursor-pointer flex items-center gap-2"
              >
                <Home className="w-4 h-4" />
                Hub & Garage
              </button>

              {hasNextRound ? (
                <button
                  onClick={onNextRound}
                  className="px-6 py-3 bg-[#22e3d2] hover:bg-[#49f3e4] text-[#04121b] font-display font-bold text-xs tracking-[0.18em] uppercase cursor-pointer flex items-center gap-2"
                >
                  Next Championship Round
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={onRaceAgain}
                  className="px-6 py-3 bg-[#22e3d2] hover:bg-[#49f3e4] text-[#04121b] font-display font-bold text-xs tracking-[0.18em] uppercase cursor-pointer flex items-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  Race Again
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

