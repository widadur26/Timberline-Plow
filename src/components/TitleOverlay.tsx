import React, { useState } from 'react';
import { RENDER_ASSETS } from '../game/assets';
import { STAGES } from '../game/config';
import { SaveData } from '../game/types';

interface TitleOverlayProps {
  save: SaveData;
  onStart: () => void;
  onSelectStage: (stageId: number) => void;
  onOpenUpgrades: () => void;
  onToggleMute: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  save,
  onStart,
  onSelectStage,
  onOpenUpgrades,
  onToggleMute,
}) => {
  const [heroFailed, setHeroFailed] = useState(false);
  const [showLive3d, setShowLive3d] = useState(false);

  return (
    <div
      className={`pointer-events-auto absolute inset-0 z-20 overflow-hidden ${
        showLive3d ? 'bg-transparent' : 'bg-[#1a2533]'
      }`}
    >
      {/* Full-bleed authentic alpine village render (toggleable to live 3D village) */}
      {!heroFailed && !showLive3d && (
        <img
          src={RENDER_ASSETS.titleHero}
          alt="Vintage red snowplow clearing an alpine village cobblestone lane at golden hour"
          referrerPolicy="no-referrer"
          onError={() => setHeroFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-[72%_58%] select-none pointer-events-none"
        />
      )}

      {/* Restrained directional scrim only where typography rests so the photograph stays crisp */}
      <div
        className="absolute inset-0 pointer-events-none transition-opacity duration-300"
        style={{
          background: showLive3d
            ? 'linear-gradient(96deg, rgba(16, 24, 36, 0.56) 0%, rgba(18, 28, 42, 0.22) 34%, rgba(18, 28, 42, 0) 62%)'
            : 'linear-gradient(96deg, rgba(16, 24, 36, 0.68) 0%, rgba(18, 28, 42, 0.34) 30%, rgba(18, 28, 42, 0) 58%)',
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: showLive3d
            ? 'linear-gradient(180deg, rgba(16, 24, 36, 0.1) 0%, rgba(16, 24, 36, 0) 50%, rgba(14, 22, 34, 0.48) 100%)'
            : 'linear-gradient(180deg, rgba(16, 24, 36, 0.12) 0%, rgba(16, 24, 36, 0) 50%, rgba(14, 22, 34, 0.58) 100%)',
        }}
      />

      {/* Foreground HUD content */}
      <div className="relative z-10 h-full w-full flex flex-col justify-between p-6 md:p-10">
        {/* Top row: Title lockup + Sound toggle */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col">
            <svg
              width="350"
              height="94"
              viewBox="0 0 350 94"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-label="Timberline Plow"
              className="w-[265px] md:w-[350px] h-auto"
            >
              <g transform="translate(2, 8)">
                <path
                  d="M14 4 L4 22 H24 L14 4 Z"
                  fill="#2f5a44"
                  stroke="#fffaf2"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                <path
                  d="M14 14 L2 32 H26 L14 14 Z"
                  fill="#3b6e52"
                  stroke="#fffaf2"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                <path
                  d="M8 29 C12 27 18 27 24 31 L29 31 C27 36 22 39 14 39 L4 39 C3 35 5 31 8 29 Z"
                  fill="#e6a83c"
                  stroke="#182230"
                  strokeWidth="1.4"
                />
                <rect x="2" y="37" width="26" height="3.5" rx="1.5" fill="#d64531" />
              </g>

              <text
                x="44"
                y="43"
                fill="#fffaf2"
                fontFamily="Fraunces, Georgia, serif"
                fontSize="39"
                fontWeight="700"
                letterSpacing="-0.6"
              >
                Timberline
              </text>
              <text
                x="45"
                y="78"
                fill="#e6a83c"
                fontFamily="Fraunces, Georgia, serif"
                fontSize="31"
                fontWeight="600"
                letterSpacing="1.2"
              >
                Plow
              </text>
              <path
                d="M132 69 H304"
                stroke="#fffaf2"
                strokeOpacity="0.45"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
            <p className="pl-[45px] -mt-1 text-sm font-medium text-[#f7f3eb]/90">
              Golden-hour village snow clearing
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowLive3d((v) => !v)}
              className="hud-panel h-10 px-4 rounded-lg text-xs font-medium text-[#e6a83c] hover:bg-[#1e2e42] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              aria-label={showLive3d ? 'Switch to Key Art' : 'Switch to Live 3D View'}
            >
              {showLive3d ? 'Key Art' : 'Live 3D View'}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="hud-panel h-10 px-4 rounded-lg text-xs font-medium text-[#f7f3eb] hover:bg-[#1e2e42] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              aria-label={save.muted ? 'Unmute audio' : 'Mute audio'}
            >
              {save.muted ? 'Sound Off' : 'Sound On'}
            </button>
          </div>
        </div>

        {/* Bottom row: Diorama route cards + Start CTA + flat control line */}
        <div className="flex flex-col items-start gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-col gap-3.5 max-w-2xl">
            {/* Cleanly framed route selector cards with unobstructed 4:3 photography */}
            <div className="grid grid-cols-3 gap-2.5 w-full max-w-[504px]">
              {STAGES.map((st) => {
                const unlocked = st.id <= save.unlockedStage;
                const active = st.id === save.currentStage;
                const record = save.records[st.id];
                const thumbSrc = RENDER_ASSETS.stageThumbs[st.id];
                return (
                  <button
                    key={st.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onSelectStage(st.id)}
                    className={`group flex flex-col overflow-hidden rounded-md text-left border transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed ${
                      active
                        ? 'border-[#e6a83c] shadow-[0_0_0_1px_#e6a83c]'
                        : 'border-white/18 hover:border-white/45'
                    }`}
                    style={{ backgroundColor: 'rgba(18, 28, 42, 0.94)' }}
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#1e2c3d]">
                      <img
                        src={thumbSrc}
                        alt={st.name}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full object-cover object-center ${
                          unlocked ? 'opacity-100' : 'grayscale opacity-40'
                        }`}
                      />
                    </div>
                    <div className="px-2.5 py-1.5 border-t border-white/10">
                      <div className="text-[11px] font-semibold text-[#fffaf2] leading-tight truncate">
                        {st.name}
                      </div>
                      <div className="text-[10px] text-[#e6a83c] leading-tight mt-0.5">
                        {!unlocked
                          ? 'Locked'
                          : record?.cleared
                            ? `${record.bestPercent}% best`
                            : st.id === 0
                              ? 'Starter route'
                              : 'Ready'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Primary CTA + Upgrades button */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onStart}
                className="hud-button-primary h-12 px-8 rounded-lg text-sm font-semibold tracking-wide cursor-pointer whitespace-nowrap shrink-0"
              >
                Start Plowing
              </button>
              <button
                type="button"
                onClick={onOpenUpgrades}
                className="hud-panel h-12 px-5 rounded-lg text-sm font-medium text-[#f7f3eb] hover:bg-[#1e2e42] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Upgrades · <span className="font-mono-num text-[#e6a83c]">{save.coins}</span>
              </button>
            </div>
          </div>

          {/* Single flat control-hint line */}
          <p
            className="text-xs font-medium text-[#f7f3eb]/90 tracking-wide whitespace-nowrap"
            style={{
              textShadow: '0 2px 10px rgba(10, 18, 28, 0.78)',
            }}
          >
            WASD Drive · Space Boost · U Upgrades · Esc Pause
          </p>
        </div>
      </div>
    </div>
  );
};
