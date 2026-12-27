import { useCallback, useEffect, useRef, useState } from 'react';
import { HudOverlay } from './components/HudOverlay';
import { TitleOverlay } from './components/TitleOverlay';
import { UpgradePanel } from './components/UpgradePanel';
import { RENDER_ASSETS } from './game/assets';
import { STAGES } from './game/config';
import { SnowPlowEngine } from './game/engine';
import { loadSave } from './game/storage';
import { HudSnapshot, SaveData, UpgradeId } from './game/types';

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SnowPlowEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [hud, setHud] = useState<HudSnapshot>({
    mode: 'title',
    stageId: 0,
    stageName: STAGES[0].name,
    stageSubtitle: STAGES[0].subtitle,
    clearedPercent: 0,
    clearedCells: 0,
    totalRoadCells: 1,
    score: 0,
    stageCoins: 0,
    totalCoins: 0,
    combo: 1,
    comboTimer01: 0,
    maxComboReached: 1,
    boostEnergy01: 1,
    isBoosting: false,
    elapsedSec: 0,
    parTimeSec: STAGES[0].parTimeSec,
    treatsFound: 0,
    treatsTotal: STAGES[0].treatCount,
    canFinishEarly: false,
    isSpotless: false,
    muted: false,
    speedKmh: 0,
    stageBonusEarned: 0,
    spotlessBonusEarned: 0,
    parBonusEarned: 0,
    floatingEvent: null,
  });
  const [upgradesOpen, setUpgradesOpen] = useState(false);
  const upgradesOpenRef = useRef(false);
  upgradesOpenRef.current = upgradesOpen;

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new SnowPlowEngine(
      el,
      (snapshot) => setHud(snapshot),
      (nextSave) => setSave(nextSave),
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleOpenUpgrades = useCallback(() => {
    if (engineRef.current && hud.mode === 'playing') {
      engineRef.current.togglePause();
    }
    setUpgradesOpen(true);
  }, [hud.mode]);

  const handleCloseUpgrades = useCallback(() => {
    setUpgradesOpen(false);
    if (engineRef.current && hud.mode === 'paused') {
      engineRef.current.togglePause();
    }
  }, [hud.mode]);

  // Global keyboard shortcuts for game shell flow
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const eng = engineRef.current;
      if (!eng) return;

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (upgradesOpenRef.current) {
          setUpgradesOpen(false);
          if (hud.mode === 'paused') eng.togglePause();
          return;
        }
        if (hud.mode === 'playing' || hud.mode === 'paused') {
          eng.togglePause();
        }
        return;
      }

      if (e.code === 'KeyU' && hud.mode !== 'stageClear') {
        if (upgradesOpenRef.current) {
          setUpgradesOpen(false);
          if (hud.mode === 'paused') eng.togglePause();
        } else {
          if (hud.mode === 'playing') eng.togglePause();
          setUpgradesOpen(true);
        }
        return;
      }

      if (e.code === 'KeyM') {
        eng.toggleMute();
        return;
      }

      if (e.code === 'KeyR' && hud.mode === 'playing') {
        eng.resetTruckPosition();
        return;
      }

      if ((e.code === 'Enter' || e.code === 'Space') && hud.mode === 'title' && !upgradesOpenRef.current) {
        e.preventDefault();
        eng.startGame();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.mode]);

  const handleBuyUpgrade = useCallback((id: UpgradeId) => {
    engineRef.current?.buyUpgrade(id);
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#6f8bab]">
      {/* Isolated WebGL canvas mount so React HUD updates never tear down the 3D scene */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Title Screen */}
      {hud.mode === 'title' && !upgradesOpen && (
        <TitleOverlay
          save={save}
          onStart={() => engineRef.current?.startGame()}
          onSelectStage={(id) => engineRef.current?.loadStage(id, false)}
          onOpenUpgrades={() => setUpgradesOpen(true)}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {/* Active Playing HUD */}
      {(hud.mode === 'playing' || hud.mode === 'paused') && (
        <HudOverlay
          hud={hud}
          onTogglePause={() => engineRef.current?.togglePause()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onOpenUpgrades={handleOpenUpgrades}
          onFinishStage={() => engineRef.current?.finishStageNow()}
          onResetTruck={() => engineRef.current?.resetTruckPosition()}
          onVirtualInput={(x, y, b) => engineRef.current?.setVirtualInput(x, y, b)}
        />
      )}

      {/* Pause Modal */}
      {hud.mode === 'paused' && !upgradesOpen && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(12, 20, 30, 0.54)' }}
          role="dialog"
          aria-modal="true"
          aria-label="Game Paused"
        >
          <div className="hud-panel w-full max-w-sm overflow-hidden rounded-lg border border-white/15 text-center">
            <div className="aspect-[16/10] w-full overflow-hidden bg-[#1a2533] border-b border-white/10">
              <img
                src={RENDER_ASSETS.stageThumbs[hud.stageId]}
                alt={hud.stageName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
            </div>
            <div className="px-5 pt-4 pb-1">
              <h2 className="font-display text-2xl font-semibold text-[#fffaf2] leading-tight">
                Paused
              </h2>
              <p className="text-xs text-[#f7f3eb]/75 mt-0.5">
                {hud.stageName} · {hud.clearedPercent}% cleared
              </p>
            </div>
            <div className="p-5 pt-3 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="hud-button-primary h-11 rounded-lg text-sm font-semibold cursor-pointer"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => setUpgradesOpen(true)}
                className="hud-button-secondary h-11 rounded-lg text-sm font-medium cursor-pointer"
              >
                Upgrades · <span className="font-mono-num text-[#e6a83c]">{save.coins}</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.replayStage()}
                className="hud-button-secondary h-11 rounded-lg text-sm font-medium cursor-pointer"
              >
                Restart Route
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stage Clear Modal */}
      {hud.mode === 'stageClear' && !upgradesOpen && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(12, 20, 30, 0.58)' }}
          role="dialog"
          aria-modal="true"
          aria-label="Route Cleared"
        >
          <div className="hud-panel w-full max-w-md overflow-hidden rounded-lg border border-white/15 text-[#f7f3eb]">
            <div className="aspect-[16/9] w-full overflow-hidden bg-[#1a2533] border-b border-white/10">
              <img
                src={RENDER_ASSETS.stageThumbs[hud.stageId]}
                alt={hud.stageName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
            </div>
            <div className="px-6 pt-4 pb-1 text-center">
              <div className="text-xs font-medium text-[#e6a83c] tracking-wide">
                {hud.isSpotless ? 'Spotless Route' : 'Route Complete'}
              </div>
              <h2 className="font-display text-3xl font-semibold text-[#fffaf2] leading-tight mt-0.5">
                {hud.stageName}
              </h2>
            </div>
            <div className="p-6 pt-4">
              <div className="grid grid-cols-3 gap-3 text-center">
              <div>
                <div className="text-[11px] text-[#f7f3eb]/65">Cleared</div>
                <div className="font-mono-num text-lg font-bold text-[#fffaf2]">
                  {hud.clearedPercent}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#f7f3eb]/65">Time</div>
                <div className="font-mono-num text-lg font-bold text-[#fffaf2]">
                  {formatTime(hud.elapsedSec)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#f7f3eb]/65">Best Combo</div>
                <div className="font-mono-num text-lg font-bold text-[#e6a83c]">
                  {hud.maxComboReached}x
                </div>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-white/12 flex flex-col gap-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#f7f3eb]/72">Route bonus</span>
                <span className="font-mono-num text-[#e6a83c]">+{hud.stageBonusEarned}</span>
              </div>
              {hud.spotlessBonusEarned > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#f7f3eb]/72">Spotless bonus</span>
                  <span className="font-mono-num text-[#e6a83c]">+{hud.spotlessBonusEarned}</span>
                </div>
              )}
              {hud.parBonusEarned > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#f7f3eb]/72">Under par time bonus</span>
                  <span className="font-mono-num text-[#e6a83c]">+{hud.parBonusEarned}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 mt-1 border-t border-white/10 text-sm font-semibold">
                <span>Total coins earned</span>
                <span className="font-mono-num text-[#e6a83c]">+{hud.stageCoins}</span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 mt-6">
              <button
                type="button"
                onClick={() => engineRef.current?.nextStage()}
                className="hud-button-primary h-11 rounded-lg text-sm font-semibold cursor-pointer"
              >
                Next Route
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setUpgradesOpen(true)}
                  className="hud-button-secondary h-10 rounded-lg text-xs font-medium cursor-pointer"
                >
                  Upgrades ({save.coins})
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.replayStage()}
                  className="hud-button-secondary h-10 rounded-lg text-xs font-medium cursor-pointer"
                >
                  Replay
                </button>
              </div>
            </div>
            </div>
          </div>
        </div>
      )}

      {/* Upgrades Workshop Modal */}
      {upgradesOpen && (
        <UpgradePanel
          save={save}
          onBuy={handleBuyUpgrade}
          onClose={handleCloseUpgrades}
        />
      )}
    </main>
  );
}
