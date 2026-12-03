import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CareerView } from './components/CareerView';
import { GarageShowroomView } from './components/GarageShowroomView';
import { MultiplayerView } from './components/MultiplayerView';
import { RaceCenterView } from './components/RaceCenterView';
import { RaceHud } from './components/RaceHud';
import { ResultsOverlay } from './components/ResultsOverlay';
import { SeasonPassView } from './components/SeasonPassView';
import { TitleScreen } from './components/TitleScreen';
import { TopNav } from './components/TopNav';
import { WorkshopView } from './components/WorkshopView';
import {
  CARS,
  CHAMPIONSHIP_ROUNDS,
  cleanCustomization,
  DEFAULT_RACE_LAPS,
  defaultCustomization,
  defaultTuneMap,
  DRIFT_CHALLENGE_TARGET,
  driverLevel,
  repairCost,
  SEASON_PASS_TIERS,
  SEASON_PRO_COST,
  SEASON_XP_PER_TIER,
  TRACKS,
  upgradeCost,
} from './game/data';
import { CoastlineEngine, type EngineRaceConfig } from './game/engine';
import { MultiplayerClient } from './game/multiplayer';
import {
  evaluateChallenges,
  loadAllTunes,
  loadCareer,
  loadCustomizations,
  loadDamageMap,
  loadGhostRecord,
  loadInitialPrefs,
  loadOwnedCars,
  loadOwnedTuneParts,
  loadSavedDesigns,
  loadSeasonPass,
  persistLightingPref,
  persistMutedPref,
  persistSelectedCarPref,
  persistTrackPref,
  persistWeatherPref,
  saveAllTunes,
  saveCareer,
  saveCustomizations,
  saveDamageMap,
  saveGhostRecord,
  saveOwnedCars,
  saveOwnedTuneParts,
  saveSavedDesigns,
  saveSeasonPass,
} from './game/storage';
import type {
  CarCustomization,
  CareerProfile,
  GhostRecord,
  HudSnapshot,
  LightingPreset,
  MultiplayerRoomState,
  RaceMode,
  RaceResultEntry,
  RaceRewardSummary,
  SavedDesign,
  ScreenView,
  SeasonPassReward,
  SeasonPassState,
  TrackId,
  TuneMap,
  TunePartId,
  WeatherPreset,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  state: 'title',
  paused: false,
  speedKmh: 0,
  gear: '1',
  rpmRatio: 0.14,
  position: 1,
  totalRacers: 6,
  lap: 1,
  totalLaps: 3,
  raceTime: 0,
  currentLapTime: 0,
  bestLapTime: -1,
  nitro: 100,
  nitroCapacity: 100,
  nitroActive: false,
  driftScore: 0,
  driftChain: 0,
  drifting: false,
  drafting: false,
  airborne: false,
  reversing: false,
  offTrack: false,
  wrongWay: false,
  damage: 0,
  countdownStep: 3,
  bannerText: '',
  subBannerText: '',
  ghostEnabled: true,
  ghostHasRecord: false,
  ghostDelta: null,
  camMode: 0,
  muted: false,
  championshipRound: 1,
  championshipRoundsTotal: CHAMPIONSHIP_ROUNDS,
  surfaceType: 'tarmac',
  surfaceLabel: 'Coastal Asphalt',
};

export default function App() {
  const prefs = useMemo(() => loadInitialPrefs(), []);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CoastlineEngine | null>(null);
  const mpRef = useRef<MultiplayerClient | null>(null);

  // Core career, season pass & garage state
  const [career, setCareer] = useState<CareerProfile>(() => loadCareer());
  const [seasonPass, setSeasonPass] = useState<SeasonPassState>(() => loadSeasonPass());
  const [ownedCars, setOwnedCars] = useState<Record<number, boolean>>(() => loadOwnedCars());
  const [tunes, setTunes] = useState<Record<number, TuneMap>>(() => loadAllTunes());
  const [ownedTunes, setOwnedTunes] = useState<Record<number, TuneMap>>(() =>
    loadOwnedTuneParts(loadAllTunes())
  );
  const [customizations, setCustomizations] = useState<Record<number, CarCustomization>>(() =>
    loadCustomizations()
  );
  const [savedDesigns, setSavedDesigns] = useState<Record<number, SavedDesign[]>>(() =>
    loadSavedDesigns()
  );
  const [damageMap, setDamageMap] = useState<Record<number, number>>(() => loadDamageMap());

  // Event & UI state
  const [selectedCar, setSelectedCar] = useState<number>(() =>
    ownedCars[prefs.selectedCar] ? prefs.selectedCar : 0
  );
  const [previewCar, setPreviewCar] = useState<number>(() =>
    ownedCars[prefs.selectedCar] ? prefs.selectedCar : 0
  );
  const [trackId, setTrackId] = useState<TrackId>(prefs.trackId);
  const [reverse, setReverse] = useState<boolean>(prefs.reverse);
  const [lighting, setLighting] = useState<LightingPreset>(prefs.lighting);
  const [weather, setWeather] = useState<WeatherPreset>(prefs.weather);
  const [mode, setMode] = useState<RaceMode>('grandprix');
  const [totalLaps, setTotalLaps] = useState<number>(DEFAULT_RACE_LAPS);
  const [muted, setMuted] = useState<boolean>(prefs.muted);

  const [activeView, setActiveView] = useState<ScreenView>('home');
  const [inRace, setInRace] = useState<boolean>(false);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Championship & results
  const [champRound, setChampRound] = useState<number>(1);
  const [champScores, setChampScores] = useState<Record<string, number>>({});
  const [results, setResults] = useState<RaceResultEntry[] | null>(null);
  const [rewardSummary, setRewardSummary] = useState<RaceRewardSummary | null>(null);
  const [newGhostSaved, setNewGhostSaved] = useState<boolean>(false);
  const [ghostRecord, setGhostRecord] = useState<GhostRecord | null>(() =>
    loadGhostRecord(prefs.trackId, prefs.reverse)
  );

  // Multiplayer state
  const [mpConnected, setMpConnected] = useState(false);
  const [mpId, setMpId] = useState<string | null>(null);
  const [mpRoom, setMpRoom] = useState<MultiplayerRoomState | null>(null);
  const [mpError, setMpError] = useState<string | null>(null);

  const showToast = useCallback((text: string) => {
    setToastMsg(text);
    if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2600);
  }, []);

  const currentCustom = useMemo(
    () => cleanCustomization(customizations[selectedCar] || defaultCustomization(selectedCar % 7)),
    [customizations, selectedCar]
  );

  const previewCustom = useMemo(
    () => cleanCustomization(customizations[previewCar] || defaultCustomization(previewCar % 7)),
    [customizations, previewCar]
  );

  const unclaimedPassCount = useMemo(() => {
    const unlockedTier = Math.min(
      SEASON_PASS_TIERS.length,
      1 + Math.floor(seasonPass.xp / SEASON_XP_PER_TIER)
    );
    let count = 0;
    for (const t of SEASON_PASS_TIERS) {
      if (t.tier <= unlockedTier) {
        if (!seasonPass.claimedFree[t.tier]) count++;
        if (seasonPass.proUnlocked && !seasonPass.claimedPro[t.tier]) count++;
      }
    }
    return count;
  }, [seasonPass]);

  const currentTune = useMemo(
    () => tunes[selectedCar] || defaultTuneMap(),
    [tunes, selectedCar]
  );

  const currentOwnedTune = useMemo(
    () => ownedTunes[selectedCar] || defaultTuneMap(),
    [ownedTunes, selectedCar]
  );

  const latestMpSetupRef = useRef({ selectedCar, currentCustom, driverName: career.driverName });
  latestMpSetupRef.current = { selectedCar, currentCustom, driverName: career.driverName };

  const buildEngineConfig = useCallback(
    (overrides?: Partial<EngineRaceConfig>): EngineRaceConfig => ({
      trackId,
      reverse,
      lighting,
      weather,
      mode,
      totalLaps: mode === 'timetrial' ? 1 : mode === 'freedrive' ? 99 : totalLaps,
      playerCarIndex: selectedCar,
      playerCustom: currentCustom,
      playerTune: currentTune,
      playerDamage: damageMap[selectedCar] || 0,
      playerName: career.driverName,
      ghostRecord,
      ghostEnabled: true,
      championshipRound: champRound,
      championshipScores: champScores,
      ...overrides,
    }),
    [
      trackId,
      reverse,
      lighting,
      weather,
      mode,
      totalLaps,
      selectedCar,
      currentCustom,
      currentTune,
      damageMap,
      career.driverName,
      ghostRecord,
      champRound,
      champScores,
    ]
  );

  // Keep latest handlers in refs so Three.js & WS callbacks never go stale
  const finishHandlerRef = useRef<
    (entries: RaceResultEntry[], newGhost: GhostRecord | null, dmg: number) => void
  >(() => {});

  finishHandlerRef.current = (entries, newGhost, dmg) => {
    setResults(entries);

    // Save vehicle condition
    if (mode !== 'multiplayer') {
      setDamageMap((prev) => {
        const next = { ...prev, [selectedCar]: Math.round(dmg) };
        saveDamageMap(next);
        return next;
      });
    }

    // Update championship scores
    if (mode === 'championship') {
      setChampScores((prev) => {
        const next = { ...prev };
        for (const r of entries) {
          next[r.name] = r.champTotalPoints ?? next[r.name] ?? 0;
        }
        return next;
      });
    }

    // Save Time Trial Ghost
    let savedGhost = false;
    if (newGhost) {
      saveGhostRecord(newGhost);
      setGhostRecord(newGhost);
      savedGhost = true;
    }
    setNewGhostSaved(savedGhost);

    // Compute career rewards
    const playerRow = entries.find((r) => r.isPlayer);
    if (!playerRow || mode === 'freedrive') {
      setRewardSummary(null);
      return;
    }

    const isMp = mode === 'multiplayer';
    const rank = playerRow.rank;
    const base = isMp
      ? 150
      : mode === 'timetrial'
        ? 260
        : mode === 'challenge'
          ? 350
          : Math.round(650 - Math.min(rank, 6) * 78);
    const drift = isMp ? Math.min(180, Math.floor(playerRow.driftScore / 320)) : Math.min(250, Math.floor(playerRow.driftScore / 300));
    const challengeBonus =
      mode === 'challenge' && playerRow.driftScore >= DRIFT_CHALLENGE_TARGET ? 500 : 0;
    const award = Math.max(0, base + drift + challengeBonus);
    const xpAward = Math.round(
      95 + (rank === 1 ? 60 : rank <= 3 ? 35 : 0) + Math.min(80, playerRow.driftScore / 25)
    );
    const seasonXpAward = Math.round(
      210 + (rank === 1 ? 110 : rank <= 3 ? 60 : 20) + Math.min(90, playerRow.driftScore / 22)
    );

    setSeasonPass((prev) => {
      const next: SeasonPassState = {
        ...prev,
        xp: prev.xp + seasonXpAward,
      };
      saveSeasonPass(next);
      return next;
    });

    setCareer((prev) => {
      const next: CareerProfile = {
        ...prev,
        records: { ...prev.records },
        daily: { ...prev.daily, claimed: { ...prev.daily.claimed } },
        weekly: { ...prev.weekly, claimed: { ...prev.weekly.claimed } },
      };
      next.races += 1;
      if (rank === 1 && mode !== 'timetrial') next.wins += 1;
      if (rank <= 3 && mode !== 'timetrial') next.podiums += 1;
      next.credits += award;
      next.earned += award;
      next.xp += xpAward;

      const cleared = evaluateChallenges(
        next,
        rank,
        playerRow.driftScore,
        mode !== 'timetrial'
      );

      const rec = { ...(next.records[trackId] || {}) };
      let newRecordLap = false;
      let newRecordRace = false;
      if (
        playerRow.bestLap !== null &&
        playerRow.bestLap < (rec.bestLap ?? Infinity)
      ) {
        rec.bestLap = playerRow.bestLap;
        rec.car = CARS[selectedCar].name;
        newRecordLap = true;
      }
      if (
        playerRow.finishTime !== null &&
        playerRow.finishTime < (rec.bestRace ?? Infinity)
      ) {
        rec.bestRace = playerRow.finishTime;
        newRecordRace = true;
      }
      next.records[trackId] = rec;
      saveCareer(next);

      setRewardSummary({
        base,
        drift,
        pickupsAward: 0,
        challengeBonus,
        award,
        xpAward,
        seasonXpAward,
        newRecordLap,
        newRecordRace,
        challengeCleared: cleared,
      });
      return next;
    });
  };

  // Mount Three.js engine & WebSocket client once
  useEffect(() => {
    if (!canvasHostRef.current) return;

    const engine = new CoastlineEngine(canvasHostRef.current, buildEngineConfig(), {
      onHud: (snapshot) => {
        setHud(snapshot);
        setMuted(snapshot.muted);
      },
      onFinish: (entries, newGhost, dmg) => {
        finishHandlerRef.current(entries, newGhost, dmg);
      },
      onBanner: () => {},
      onTelemetrySend: (packet) => {
        mpRef.current?.sendTelemetry(packet);
      },
    });
    engine.setMuted(muted);
    engineRef.current = engine;

    const mp = new MultiplayerClient({
      onConnected: (connected, myId) => {
        setMpConnected(connected);
        setMpId(myId);
      },
      onRoomState: (room) => {
        setMpRoom(room);
        setMpError(null);
      },
      onRaceStart: (room) => {
        const latest = latestMpSetupRef.current;
        setMpRoom(room);
        setMode('multiplayer');
        setTrackId(room.trackId);
        setReverse(room.reverse);
        setLighting(room.lighting);
        setWeather(room.weather);
        setTotalLaps(room.laps);
        setResults(null);
        setRewardSummary(null);
        setInRace(true);

        engineRef.current?.startRace({
          trackId: room.trackId,
          reverse: room.reverse,
          lighting: room.lighting,
          weather: room.weather,
          mode: 'multiplayer',
          totalLaps: room.laps,
          playerCarIndex: latest.selectedCar,
          playerCustom: latest.currentCustom,
          playerTune: defaultTuneMap(),
          playerDamage: 0,
          playerName: latest.driverName,
          ghostRecord: null,
          ghostEnabled: false,
          championshipRound: 1,
          championshipScores: {},
          multiplayerRoster: {
            myId: mp.myId || '',
            members: room.members,
            fillAI: room.fillAI,
          },
        });
      },
      onReturnLobby: (room) => {
        const latest = latestMpSetupRef.current;
        setMpRoom(room);
        setInRace(false);
        setResults(null);
        setRewardSummary(null);
        setMode('grandprix');
        setActiveView('multiplayer');
        engineRef.current?.returnToTitle({
          trackId: room.trackId,
          reverse: room.reverse,
          lighting: room.lighting,
          weather: room.weather,
          mode: 'grandprix',
          totalLaps: room.laps,
          playerCarIndex: latest.selectedCar,
          playerCustom: latest.currentCustom,
          playerTune: defaultTuneMap(),
          playerDamage: 0,
          playerName: latest.driverName,
          ghostRecord: null,
          ghostEnabled: false,
          championshipRound: 1,
          championshipScores: {},
        });
      },
      onTelemetry: (peerId, packet) => {
        engineRef.current?.applyRemoteTelemetry(peerId, packet);
      },
      onPeerLeft: (peerId) => {
        engineRef.current?.markRemoteDropped(peerId);
      },
      onError: (msg) => {
        setMpError(msg);
        showToast(msg);
      },
    });
    mp.connect();
    mpRef.current = mp;

    return () => {
      mp.dispose();
      engine.dispose();
      engineRef.current = null;
      mpRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync showroom turntable vs circuit overview whenever view changes
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || inRace) return;
    const isGarage = activeView === 'garage';
    const showroomViews = isGarage || activeView === 'workshop';
    engine.setShowroomMode(
      showroomViews,
      isGarage ? previewCar : selectedCar,
      isGarage ? previewCustom : currentCustom
    );
  }, [activeView, inRace, selectedCar, currentCustom, previewCar, previewCustom]);

  // Handlers
  const handleSelectTrack = (id: TrackId) => {
    setTrackId(id);
    persistTrackPref(id, reverse);
    setGhostRecord(loadGhostRecord(id, reverse));
    engineRef.current?.rebuildWorld(id, reverse);
    engineRef.current?.setupGrid(buildEngineConfig({ trackId: id }));
    showToast(`Circuit loaded: ${TRACKS[id].name}`);
  };

  const handleToggleReverse = () => {
    const nextRev = !reverse;
    setReverse(nextRev);
    persistTrackPref(trackId, nextRev);
    setGhostRecord(loadGhostRecord(trackId, nextRev));
    engineRef.current?.rebuildWorld(trackId, nextRev);
    engineRef.current?.setupGrid(buildEngineConfig({ reverse: nextRev }));
    showToast(nextRev ? 'Reverse Circuit Active' : 'Standard Circuit Active');
  };

  const handleSelectLighting = (l: LightingPreset) => {
    setLighting(l);
    persistLightingPref(l);
    engineRef.current?.applyAtmosphere(l, weather);
  };

  const handleSelectWeather = (w: WeatherPreset) => {
    setWeather(w);
    persistWeatherPref(w);
    engineRef.current?.applyAtmosphere(lighting, w);
  };

  const handleStartRace = (overrideMode?: RaceMode) => {
    const useMode = overrideMode || (mode === 'multiplayer' ? 'grandprix' : mode);
    if (overrideMode) setMode(overrideMode);
    if (useMode === 'championship') {
      setChampRound(1);
      setChampScores({});
    }
    setResults(null);
    setRewardSummary(null);
    setNewGhostSaved(false);
    setInRace(true);

    const gRec = useMode === 'timetrial' ? loadGhostRecord(trackId, reverse) : null;
    setGhostRecord(gRec);
    engineRef.current?.startRace(
      buildEngineConfig({
        mode: useMode,
        totalLaps: useMode === 'timetrial' ? 1 : useMode === 'freedrive' ? 99 : totalLaps,
        ghostRecord: gRec,
        championshipRound: useMode === 'championship' ? 1 : champRound,
        championshipScores: useMode === 'championship' ? {} : champScores,
      })
    );
  };

  const handleNextChampRound = () => {
    const order: TrackId[] = ['coast', 'city', 'alpine', 'canyon'];
    const nextTrack = order[(order.indexOf(trackId) + 1) % order.length];
    const nextRound = champRound + 1;
    setChampRound(nextRound);
    setTrackId(nextTrack);
    persistTrackPref(nextTrack, reverse);
    setResults(null);
    setRewardSummary(null);
    engineRef.current?.startRace(
      buildEngineConfig({
        trackId: nextTrack,
        mode: 'championship',
        championshipRound: nextRound,
      })
    );
  };

  const handleReturnToHub = () => {
    setInRace(false);
    setResults(null);
    setRewardSummary(null);
    if (mode === 'multiplayer') {
      setMode('grandprix');
      mpRef.current?.returnToLobby();
    }
    engineRef.current?.returnToTitle(buildEngineConfig());
  };

  const handleQuitRoom = () => {
    setInRace(false);
    setResults(null);
    setRewardSummary(null);
    setMode('grandprix');
    mpRef.current?.leaveRoom();
    setMpRoom(null);
    setActiveView('home');
    engineRef.current?.returnToTitle(buildEngineConfig({ mode: 'grandprix' }));
    showToast('Left multiplayer room');
  };

  const handleBackToRoomLobby = () => {
    mpRef.current?.returnToLobby();
  };

  const handleSelectCar = (idx: number) => {
    setPreviewCar(idx);
    if (!ownedCars[idx]) return;
    setSelectedCar(idx);
    persistSelectedCarPref(idx);
    mpRef.current?.updateMember({
      carIndex: idx,
      custom: cleanCustomization(customizations[idx] || defaultCustomization(idx % 7)),
    });
  };

  const handleUnlockCar = (idx: number) => {
    const car = CARS[idx];
    if (car.passTier) {
      setActiveView('season');
      showToast(`${car.name} unlocks at Season Pass Tier ${car.passTier}`);
      return;
    }
    const lvl = driverLevel(career.xp);
    const reqLvl = car.unlockLevel || 1;
    const cost = car.unlockCost || 0;
    if (lvl < reqLvl) {
      showToast(`Requires Driver Level ${reqLvl}`);
      return;
    }
    if (career.credits < cost) {
      showToast(`Need ${cost.toLocaleString()} CR to unlock ${car.name}`);
      return;
    }
    setCareer((prev) => {
      const next = { ...prev, credits: prev.credits - cost };
      saveCareer(next);
      return next;
    });
    setOwnedCars((prev) => {
      const next = { ...prev, [idx]: true };
      saveOwnedCars(next);
      return next;
    });
    setPreviewCar(idx);
    setSelectedCar(idx);
    persistSelectedCarPref(idx);
    showToast(`Unlocked ${car.name}!`);
  };

  const applySeasonReward = (
    reward: SeasonPassReward,
    creditsAcc: { value: number },
    newCarsAcc: number[]
  ) => {
    if (reward.type === 'credits' && reward.credits) {
      creditsAcc.value += reward.credits;
    } else if (reward.type === 'car' && typeof reward.carIndex === 'number') {
      newCarsAcc.push(reward.carIndex);
    }
  };

  const handleUnlockProPass = () => {
    if (seasonPass.proUnlocked) return;
    if (career.credits < SEASON_PRO_COST) {
      showToast(`Need ${SEASON_PRO_COST.toLocaleString()} CR for Pro Pass`);
      return;
    }
    setCareer((prev) => {
      const next = { ...prev, credits: prev.credits - SEASON_PRO_COST };
      saveCareer(next);
      return next;
    });
    setSeasonPass((prev) => {
      const next = { ...prev, proUnlocked: true };
      saveSeasonPass(next);
      return next;
    });
    showToast('Pro Pass Unlocked! Claim Pro rewards now.');
  };

  const handleClaimPassReward = (tierNum: number, track: 'free' | 'pro') => {
    const unlockedTier = Math.min(
      SEASON_PASS_TIERS.length,
      1 + Math.floor(seasonPass.xp / SEASON_XP_PER_TIER)
    );
    if (tierNum > unlockedTier) return;
    if (track === 'pro' && !seasonPass.proUnlocked) return;
    const tierDef = SEASON_PASS_TIERS.find((t) => t.tier === tierNum);
    if (!tierDef) return;
    if (track === 'free' && seasonPass.claimedFree[tierNum]) return;
    if (track === 'pro' && seasonPass.claimedPro[tierNum]) return;

    const reward = track === 'free' ? tierDef.free : tierDef.pro;
    const creditsAcc = { value: 0 };
    const newCarsAcc: number[] = [];
    applySeasonReward(reward, creditsAcc, newCarsAcc);

    setSeasonPass((prev) => {
      const next: SeasonPassState = {
        ...prev,
        claimedFree: track === 'free' ? { ...prev.claimedFree, [tierNum]: true } : prev.claimedFree,
        claimedPro: track === 'pro' ? { ...prev.claimedPro, [tierNum]: true } : prev.claimedPro,
      };
      saveSeasonPass(next);
      return next;
    });

    if (creditsAcc.value > 0) {
      setCareer((prev) => {
        const next = { ...prev, credits: prev.credits + creditsAcc.value, earned: prev.earned + creditsAcc.value };
        saveCareer(next);
        return next;
      });
    }
    if (newCarsAcc.length > 0) {
      const unlockedIdx = newCarsAcc[0];
      setOwnedCars((prev) => {
        const next = { ...prev, [unlockedIdx]: true };
        saveOwnedCars(next);
        return next;
      });
      setPreviewCar(unlockedIdx);
      setSelectedCar(unlockedIdx);
      persistSelectedCarPref(unlockedIdx);
    }
    showToast(`Claimed Tier ${tierNum}: ${reward.label}`);
  };

  const handleClaimAllPass = () => {
    const unlockedTier = Math.min(
      SEASON_PASS_TIERS.length,
      1 + Math.floor(seasonPass.xp / SEASON_XP_PER_TIER)
    );
    const creditsAcc = { value: 0 };
    const newCarsAcc: number[] = [];
    const nextClaimFree = { ...seasonPass.claimedFree };
    const nextClaimPro = { ...seasonPass.claimedPro };
    let claimedItems = 0;

    for (const t of SEASON_PASS_TIERS) {
      if (t.tier > unlockedTier) break;
      if (!nextClaimFree[t.tier]) {
        nextClaimFree[t.tier] = true;
        applySeasonReward(t.free, creditsAcc, newCarsAcc);
        claimedItems++;
      }
      if (seasonPass.proUnlocked && !nextClaimPro[t.tier]) {
        nextClaimPro[t.tier] = true;
        applySeasonReward(t.pro, creditsAcc, newCarsAcc);
        claimedItems++;
      }
    }
    if (claimedItems === 0) return;

    setSeasonPass((prev) => {
      const next = { ...prev, claimedFree: nextClaimFree, claimedPro: nextClaimPro };
      saveSeasonPass(next);
      return next;
    });
    if (creditsAcc.value > 0) {
      setCareer((prev) => {
        const next = { ...prev, credits: prev.credits + creditsAcc.value, earned: prev.earned + creditsAcc.value };
        saveCareer(next);
        return next;
      });
    }
    if (newCarsAcc.length > 0) {
      setOwnedCars((prev) => {
        const next = { ...prev };
        for (const ci of newCarsAcc) next[ci] = true;
        saveOwnedCars(next);
        return next;
      });
      const lastCar = newCarsAcc[newCarsAcc.length - 1];
      setPreviewCar(lastCar);
      setSelectedCar(lastCar);
      persistSelectedCarPref(lastCar);
    }
    showToast(`Claimed ${claimedItems} Season Pass reward${claimedItems > 1 ? 's' : ''}!`);
  };

  const handleInspectCar = (carIdx: number) => {
    setPreviewCar(carIdx);
    if (ownedCars[carIdx]) {
      setSelectedCar(carIdx);
      persistSelectedCarPref(carIdx);
    }
    setActiveView('garage');
  };

  const handleRepairCar = (idx: number) => {
    const dmg = damageMap[idx] || 0;
    if (dmg <= 0) return;
    const cost = repairCost(dmg);
    if (career.credits < cost) {
      showToast(`Need ${cost} CR to repair chassis`);
      return;
    }
    setCareer((prev) => {
      const next = { ...prev, credits: prev.credits - cost };
      saveCareer(next);
      return next;
    });
    setDamageMap((prev) => {
      const next = { ...prev, [idx]: 0 };
      saveDamageMap(next);
      return next;
    });
    showToast(`${CARS[idx].name} repaired to 100%`);
  };

  const handleUpdateCustom = (patch: Partial<CarCustomization>) => {
    setCustomizations((prev) => {
      const nextCar = cleanCustomization({ ...currentCustom, ...patch });
      const next = { ...prev, [selectedCar]: nextCar };
      saveCustomizations(next);
      mpRef.current?.updateMember({ custom: nextCar });
      return next;
    });
  };

  const handleSaveDesign = (name: string) => {
    const item: SavedDesign = {
      id: `d_${Date.now()}`,
      name: name.slice(0, 24),
      custom: currentCustom,
    };
    setSavedDesigns((prev) => {
      const list = [item, ...(prev[selectedCar] || [])].slice(0, 5);
      const next = { ...prev, [selectedCar]: list };
      saveSavedDesigns(next);
      return next;
    });
    showToast(`Saved build "${item.name}"`);
  };

  const handleLoadDesign = (d: SavedDesign) => {
    handleUpdateCustom(d.custom);
    showToast(`Loaded build "${d.name}"`);
  };

  const handleDeleteDesign = (id: string) => {
    setSavedDesigns((prev) => {
      const list = (prev[selectedCar] || []).filter((x) => x.id !== id);
      const next = { ...prev, [selectedCar]: list };
      saveSavedDesigns(next);
      return next;
    });
  };

  const handleUpgradeOrEquipPart = (partId: TunePartId, targetLevel: number) => {
    const owned = currentOwnedTune[partId];
    if (targetLevel > owned) {
      const cost = upgradeCost(currentTune[partId]);
      if (career.credits < cost) {
        showToast(`Need ${cost} CR for Stage ${targetLevel}`);
        return;
      }
      setCareer((prev) => {
        const next = { ...prev, credits: prev.credits - cost };
        saveCareer(next);
        return next;
      });
      setOwnedTunes((prev) => {
        const nextCar = { ...(prev[selectedCar] || defaultTuneMap()), [partId]: targetLevel };
        const next = { ...prev, [selectedCar]: nextCar };
        saveOwnedTuneParts(next);
        return next;
      });
    }
    setTunes((prev) => {
      const nextCar = { ...(prev[selectedCar] || defaultTuneMap()), [partId]: targetLevel };
      const next = { ...prev, [selectedCar]: nextCar };
      saveAllTunes(next);
      return next;
    });
    showToast(`${partId.toUpperCase()} set to Stage ${targetLevel}`);
  };

  const handleToggleMute = () => {
    const next = engineRef.current ? engineRef.current.toggleMute() : !muted;
    setMuted(next);
    persistMutedPref(next);
  };

  const handleUpdateDriverName = (name: string) => {
    const clean = name.slice(0, 16);
    setCareer((prev) => {
      const next = { ...prev, driverName: clean || 'Driver' };
      saveCareer(next);
      return next;
    });
    mpRef.current?.updateMember({ name: clean || 'Driver' });
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#050b14]">
      {/* Persistent Full-Bleed WebGL Canvas */}
      <div ref={canvasHostRef} className="fixed inset-0 z-0" />

      {/* Transient Notification Toast */}
      {toastMsg && (
        <div className="fixed top-16 inset-x-0 z-50 flex justify-center pointer-events-none px-4">
          <div className="bg-[#060f1d]/95 border border-[#22e3d2] px-4 py-2 text-xs font-display font-bold tracking-[0.16em] uppercase text-[#22e3d2] shadow-lg">
            {toastMsg}
          </div>
        </div>
      )}

      {/* Hub / Menu Screens */}
      {!inRace && (
        <>
          {activeView === 'home' ? (
            <TitleScreen
              trackId={trackId}
              reverse={reverse}
              carIndex={selectedCar}
              career={career}
              onPlayNow={() => handleStartRace('grandprix')}
              onNavigate={(v) => {
                if (v === 'garage') setPreviewCar(selectedCar);
                setActiveView(v);
              }}
            />
          ) : (
            <TopNav
              activeView={activeView}
              career={career}
              muted={muted}
              unclaimedPassCount={unclaimedPassCount}
              onNavigate={(v) => {
                if (v === 'garage') setPreviewCar(selectedCar);
                setActiveView(v);
              }}
              onToggleMute={handleToggleMute}
              onLaunchRace={() => handleStartRace()}
            />
          )}

          {activeView === 'race' && (
            <RaceCenterView
              trackId={trackId}
              reverse={reverse}
              lighting={lighting}
              weather={weather}
              mode={mode}
              totalLaps={totalLaps}
              career={career}
              ghostRecord={ghostRecord}
              onSelectTrack={handleSelectTrack}
              onToggleReverse={handleToggleReverse}
              onSelectLighting={handleSelectLighting}
              onSelectWeather={handleSelectWeather}
              onSelectMode={(m) => setMode(m)}
              onSelectLaps={(l) => setTotalLaps(l)}
              onStartRace={() => handleStartRace()}
            />
          )}

          {activeView === 'garage' && (
            <GarageShowroomView
              selectedCar={previewCar}
              ownedCars={ownedCars}
              tunes={{
                ...tunes,
                [selectedCar]: currentTune,
              }}
              damageMap={damageMap}
              career={career}
              onSelectCar={handleSelectCar}
              onUnlockCar={handleUnlockCar}
              onRepairCar={handleRepairCar}
              onOpenWorkshop={() => setActiveView('workshop')}
              onOpenSeasonPass={() => setActiveView('season')}
              onRaceCar={() => handleStartRace()}
              onShowroomDrag={(dx) => engineRef.current?.dragShowroom(dx)}
              onShowroomZoom={(dy) => engineRef.current?.zoomShowroom(dy)}
              onShowroomPreset={(p) => engineRef.current?.setShowroomPreset(p)}
            />
          )}

          {activeView === 'workshop' && (
            <WorkshopView
              carIndex={selectedCar}
              custom={currentCustom}
              tune={currentTune}
              ownedTune={currentOwnedTune}
              savedDesigns={savedDesigns[selectedCar] || []}
              career={career}
              onUpdateCustom={handleUpdateCustom}
              onSaveDesign={handleSaveDesign}
              onLoadDesign={handleLoadDesign}
              onDeleteDesign={handleDeleteDesign}
              onUpgradeOrEquipPart={handleUpgradeOrEquipPart}
              onShowroomDrag={(dx) => engineRef.current?.dragShowroom(dx)}
              onShowroomZoom={(dy) => engineRef.current?.zoomShowroom(dy)}
              onShowroomPreset={(p) => engineRef.current?.setShowroomPreset(p)}
            />
          )}

          {activeView === 'season' && (
            <SeasonPassView
              seasonPass={seasonPass}
              career={career}
              ownedCars={ownedCars}
              onUnlockPro={handleUnlockProPass}
              onClaimReward={handleClaimPassReward}
              onClaimAll={handleClaimAllPass}
              onInspectCar={handleInspectCar}
            />
          )}

          {activeView === 'multiplayer' && (
            <MultiplayerView
              connected={mpConnected}
              myId={mpId}
              room={mpRoom}
              driverName={career.driverName}
              mpError={mpError}
              onUpdateDriverName={handleUpdateDriverName}
              onCreateRoom={() => {
                setMpError(null);
                mpRef.current?.createRoom({
                  name: career.driverName,
                  carIndex: selectedCar,
                  custom: currentCustom,
                  trackId,
                  reverse,
                  lighting,
                  weather,
                  laps: totalLaps,
                  fillAI: true,
                });
              }}
              onJoinRoom={(code) => {
                setMpError(null);
                mpRef.current?.joinRoom({
                  code,
                  name: career.driverName,
                  carIndex: selectedCar,
                  custom: currentCustom,
                });
              }}
              onLeaveRoom={() => mpRef.current?.leaveRoom()}
              onUpdateSettings={(patch) => mpRef.current?.updateSettings(patch)}
              onStartRace={() => mpRef.current?.startRace()}
            />
          )}

          {activeView === 'career' && (
            <CareerView
              career={career}
              ownedCars={ownedCars}
              onUpdateDriverName={handleUpdateDriverName}
            />
          )}
        </>
      )}

      {/* Active Race HUD & Results */}
      {inRace && !results && (
        <RaceHud
          hud={hud}
          mode={mode}
          trackId={trackId}
          reverse={reverse}
          isMpHost={!!(mpRoom && mpId && mpRoom.hostId === mpId)}
          mpRoomCode={mpRoom?.code}
          onAttachMinimap={(c) => engineRef.current?.setMinimapCanvas(c)}
          onPauseToggle={() => engineRef.current?.setPaused(!hud.paused)}
          onRestart={() => handleStartRace(mode)}
          onResetCar={() => engineRef.current?.resetPlayerToTrack()}
          onBackToRoomLobby={handleBackToRoomLobby}
          onQuitRoom={handleQuitRoom}
          onExitToMenu={handleReturnToHub}
          onCycleCamera={() => engineRef.current?.cycleCamera()}
          onToggleMute={handleToggleMute}
          onToggleGhost={() => engineRef.current?.toggleGhost()}
          onTouchKey={(k, pressed) => {
            if (engineRef.current) engineRef.current.touchKeys[k] = pressed;
          }}
        />
      )}

      {inRace && results && (
        <ResultsOverlay
          mode={mode}
          results={results}
          rewards={rewardSummary}
          newGhostSaved={newGhostSaved}
          championshipRound={champRound}
          championshipRoundsTotal={CHAMPIONSHIP_ROUNDS}
          mpRoom={mpRoom}
          mpId={mpId}
          onRaceAgain={() => handleStartRace(mode)}
          onNextRound={handleNextChampRound}
          onReturnHub={handleReturnToHub}
          onVoteRematch={() => mpRef.current?.voteRematch()}
          onHostRematch={() => mpRef.current?.startRace()}
          onBackToRoomLobby={handleBackToRoomLobby}
          onQuitRoom={handleQuitRoom}
        />
      )}
    </div>
  );
}
