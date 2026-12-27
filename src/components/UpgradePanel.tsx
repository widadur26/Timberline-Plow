import React, { useState } from 'react';
import { RENDER_ASSETS } from '../game/assets';
import { UPGRADE_DEFS, getUpgradeCost } from '../game/config';
import { SaveData, UpgradeId } from '../game/types';

interface UpgradePanelProps {
  save: SaveData;
  onBuy: (id: UpgradeId) => void;
  onClose: () => void;
}

export const UpgradePanel: React.FC<UpgradePanelProps> = ({ save, onBuy, onClose }) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(12, 20, 30, 0.7)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Truck Upgrades"
    >
      <div className="hud-panel w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-lg border border-white/15 text-[#f7f3eb]">
        {/* Unobstructed alpine garage truck frame showing full blade, tires, and roof beacon */}
        <div className="relative aspect-[16/9] sm:aspect-[2/1] w-full overflow-hidden bg-[#161e28] border-b border-white/10">
          {!imgFailed && (
            <img
              src={RENDER_ASSETS.upgradeTruck}
              alt="Weathered red snowplow truck inside a timber alpine workshop"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-[50%_54%]"
            />
          )}
          <div className="absolute top-3 right-3 flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="hud-panel h-9 px-3.5 rounded-md text-xs font-medium text-[#f7f3eb] border border-white/15 hover:bg-[#1e2e42] transition-colors cursor-pointer whitespace-nowrap"
            >
              Close
            </button>
          </div>
        </div>

        {/* Clean dedicated Workshop header bar separated from the photo */}
        <div className="px-5 pt-4 pb-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#fffaf2] leading-tight">
              Workshop Upgrades
            </h2>
            <p className="text-xs text-[#f7f3eb]/72 mt-0.5">
              Saved automatically and applied immediately to your plow truck.
            </p>
          </div>
          <div className="px-3 py-1.5 rounded-md border border-white/12 bg-white/5 flex items-center gap-1.5 text-xs shrink-0">
            <span className="text-[#f7f3eb]/72">Coins</span>
            <span className="font-mono-num text-sm font-bold text-[#e6a83c]">
              {save.coins}
            </span>
          </div>
        </div>

        {/* Upgrades grid */}
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {UPGRADE_DEFS.map((def) => {
            const level = save.upgrades[def.id];
            const isMax = level >= def.maxLevel;
            const cost = getUpgradeCost(def.id, level);
            const canAfford = !isMax && save.coins >= cost;

            return (
              <div
                key={def.id}
                className="flex flex-col justify-between p-4 rounded-lg border border-white/10"
                style={{ backgroundColor: 'rgba(255, 255, 255, 0.04)' }}
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#fffaf2]">{def.name}</h3>
                    <span className="font-mono-num text-xs text-[#e6a83c]">
                      {def.effectLabel(level)}
                    </span>
                  </div>
                  <p className="text-xs text-[#f7f3eb]/70 mt-1.5 leading-relaxed">
                    {def.description}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 mt-4 pt-3 border-t border-white/8">
                  <div className="flex items-center gap-1" aria-label={`Level ${level} of ${def.maxLevel}`}>
                    {Array.from({ length: def.maxLevel }).map((_, i) => (
                      <span
                        key={i}
                        className="block h-1.5 w-4 rounded-sm"
                        style={{
                          backgroundColor:
                            i < level ? '#e6a83c' : 'rgba(247, 243, 235, 0.16)',
                        }}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onBuy(def.id)}
                    className={`h-8 px-3.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed ${
                      isMax
                        ? 'bg-white/8 text-[#f7f3eb]/50'
                        : canAfford
                          ? 'bg-[#d64531] text-[#fffaf2] hover:bg-[#e2533e]'
                          : 'bg-white/10 text-[#f7f3eb]/45'
                    }`}
                  >
                    {isMax ? 'Maxed' : (
                      <span className="font-mono-num">{cost} coins</span>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
