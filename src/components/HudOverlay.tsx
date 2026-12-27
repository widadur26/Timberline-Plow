import React, { useRef } from 'react';
import { Pause, Play, Volume2, VolumeX, Wrench } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onOpenUpgrades: () => void;
  onFinishStage: () => void;
  onResetTruck: () => void;
  onVirtualInput: (x: number, y: number, boost: boolean) => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  onTogglePause,
  onToggleMute,
  onOpenUpgrades,
  onFinishStage,
  onResetTruck,
  onVirtualInput,
}) => {
  const stickOrigin = useRef<{ x: number; y: number } | null>(null);
  const stickVec = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const boostHeld = useRef(false);

  const handleStickStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    stickOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateStick(e.clientX, e.clientY);
  };

  const updateStick = (cx: number, cy: number) => {
    if (!stickOrigin.current) return;
    const dx = cx - stickOrigin.current.x;
    const dy = cy - stickOrigin.current.y;
    const maxR = 42;
    const nx = Math.max(-1, Math.min(1, dx / maxR));
    const ny = Math.max(-1, Math.min(1, -dy / maxR));
    stickVec.current = { x: nx, y: ny };
    onVirtualInput(nx, ny, boostHeld.current);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stickOrigin.current) return;
    updateStick(e.clientX, e.clientY);
  };

  const handleStickEnd = () => {
    stickOrigin.current = null;
    stickVec.current = { x: 0, y: 0 };
    onVirtualInput(0, 0, boostHeld.current);
  };

  const underPar = hud.elapsedSec <= hud.parTimeSec;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-4 md:p-5">
      {/* Top Perimeter Clusters */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Stage progress */}
        <div className="hud-panel rounded-lg px-4 py-2.5 min-w-[210px]">
          <div className="flex items-baseline justify-between gap-4">
            <span className="font-display text-sm font-semibold text-[#fffaf2] whitespace-nowrap">
              {hud.stageName}
            </span>
            <span className="font-mono-num text-sm font-bold text-[#e6a83c]">
              {hud.clearedPercent}%
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full rounded-sm overflow-hidden bg-white/12">
            <div
              className="h-full rounded-sm transition-[width] duration-150"
              style={{
                width: `${hud.clearedPercent}%`,
                backgroundColor: hud.canFinishEarly ? '#69c28a' : '#e6a83c',
              }}
            />
          </div>
          <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[#f7f3eb]/78 whitespace-nowrap">
            <span className={`font-mono-num ${underPar ? 'text-[#f7f3eb]' : 'text-[#e6a83c]'}`}>
              {formatTime(hud.elapsedSec)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">
              Par {formatTime(hud.parTimeSec)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">
              {hud.treatsFound}/{hud.treatsTotal} Gifts
            </span>
          </div>
        </div>

        {/* Center Top: subtle transient milestone text */}
        {hud.floatingEvent && (
          <div
            key={hud.floatingEvent.id}
            className="hidden sm:block font-display text-xl font-bold tracking-tight"
            style={{
              color: hud.floatingEvent.color,
              textShadow: '0 2px 12px rgba(12, 20, 30, 0.72)',
            }}
          >
            {hud.floatingEvent.text}
          </div>
        )}

        {/* Top-Right: Coins & action buttons */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="hud-panel h-10 px-3.5 rounded-lg flex items-center gap-2 text-xs font-medium whitespace-nowrap">
            <span className="text-[#f7f3eb]/72">Coins</span>
            <span className="font-mono-num text-sm font-bold text-[#e6a83c]">
              {hud.totalCoins}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenUpgrades}
            className="hud-panel h-10 px-3 rounded-lg flex items-center gap-1.5 text-xs font-medium text-[#f7f3eb] hover:bg-[#1e2e42] transition-colors cursor-pointer whitespace-nowrap"
            title="Upgrades (U)"
          >
            <Wrench className="w-3.5 h-3.5 text-[#e6a83c]" />
            <span className="hidden sm:inline">Upgrades</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="hud-panel h-10 w-10 rounded-lg flex items-center justify-center text-[#f7f3eb] hover:bg-[#1e2e42] transition-colors cursor-pointer"
            title={hud.muted ? 'Unmute (M)' : 'Mute (M)'}
            aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
          >
            {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onTogglePause}
            className="hud-panel h-10 w-10 rounded-lg flex items-center justify-center text-[#f7f3eb] hover:bg-[#1e2e42] transition-colors cursor-pointer"
            title="Pause (Esc)"
            aria-label="Pause game"
          >
            {hud.mode === 'paused' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Bottom Perimeter Strip */}
      <div className="flex items-end justify-between gap-4">
        {/* Touch virtual joystick (shown only on touch/mobile viewports) */}
        <div
          onPointerDown={handleStickStart}
          onPointerMove={handleStickMove}
          onPointerUp={handleStickEnd}
          onPointerCancel={handleStickEnd}
          className="pointer-events-auto md:hidden hud-panel w-24 h-24 rounded-full flex items-center justify-center opacity-85"
          aria-label="Steering joystick"
        >
          <div className="w-10 h-10 rounded-full bg-[#e6a83c]/75" />
        </div>

        {/* Center Compact Status Bar */}
        <div className="pointer-events-auto mx-auto hud-panel rounded-lg px-4 py-2 flex items-center gap-5">
          {/* Combo Multiplier */}
          <div className="min-w-[82px]">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] text-[#f7f3eb]/68">Combo</span>
              <span
                className="font-mono-num text-sm font-bold"
                style={{ color: hud.combo >= 3 ? '#ffcf6e' : '#fffaf2' }}
              >
                {hud.combo}x
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full rounded-sm overflow-hidden bg-white/12">
              <div
                className="h-full rounded-sm"
                style={{
                  width: `${Math.round(hud.comboTimer01 * 100)}%`,
                  backgroundColor: hud.combo >= 5 ? '#d64531' : '#e6a83c',
                }}
              />
            </div>
          </div>

          <span className="h-6 w-px bg-white/12" aria-hidden="true" />

          {/* Turbo Boost Bar */}
          <div className="min-w-[88px]">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] text-[#f7f3eb]/68">Boost</span>
              <span className="font-mono-num text-[11px] text-[#f7f3eb]/85">
                {hud.speedKmh} km/h
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full rounded-sm overflow-hidden bg-white/12">
              <div
                className="h-full rounded-sm"
                style={{
                  width: `${Math.round(hud.boostEnergy01 * 100)}%`,
                  backgroundColor: hud.isBoosting ? '#fff2cc' : '#d64531',
                }}
              />
            </div>
          </div>

          <span className="hidden sm:block h-6 w-px bg-white/12" aria-hidden="true" />

          {/* Score */}
          <div className="hidden sm:block text-right min-w-[68px]">
            <div className="text-[11px] text-[#f7f3eb]/68">Score</div>
            <div className="font-mono-num text-sm font-semibold text-[#fffaf2]">
              {hud.score.toLocaleString()}
            </div>
          </div>

          {/* Early finish button once route hits 90% */}
          {hud.canFinishEarly && (
            <>
              <span className="h-6 w-px bg-white/12" aria-hidden="true" />
              <button
                type="button"
                onClick={onFinishStage}
                className="h-8 px-3.5 rounded-md text-xs font-semibold bg-[#4a9c6d] text-[#fffaf2] hover:bg-[#58ad7c] transition-colors cursor-pointer whitespace-nowrap"
              >
                Finish Route
              </button>
            </>
          )}
        </div>

        {/* Touch Boost button (mobile only) */}
        <button
          type="button"
          onPointerDown={() => {
            boostHeld.current = true;
            onVirtualInput(stickVec.current.x, stickVec.current.y, true);
          }}
          onPointerUp={() => {
            boostHeld.current = false;
            onVirtualInput(stickVec.current.x, stickVec.current.y, false);
          }}
          onPointerCancel={() => {
            boostHeld.current = false;
            onVirtualInput(stickVec.current.x, stickVec.current.y, false);
          }}
          className="pointer-events-auto md:hidden hud-button-primary h-16 px-5 rounded-full text-xs font-semibold"
        >
          Boost
        </button>

        {/* Quiet desktop reset shortcut */}
        <button
          type="button"
          onClick={onResetTruck}
          className="pointer-events-auto hidden md:block hud-panel h-9 px-3 rounded-lg text-[11px] font-medium text-[#f7f3eb] hover:bg-[#1e2e42] transition-colors cursor-pointer whitespace-nowrap"
          title="Recenter truck (R)"
        >
          Reset Truck
        </button>
      </div>
    </div>
  );
};
