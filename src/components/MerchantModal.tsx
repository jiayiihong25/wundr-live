import { Coins, Heart, Sparkles, X } from 'lucide-react';
import type { PlayerProfile } from '../../shared/types';
import { chiptune } from '../engine/audio';

interface MerchantModalProps {
  profile: PlayerProfile;
  onPurchase: (item: 'potion' | 'spellbook' | 'heart') => void;
  onClose: () => void;
}

const SHOP_ITEMS = [
  {
    id: 'potion' as const,
    name: 'Berry Potion',
    description: 'Restores 45% HP during any battle.',
    cost: 15,
    emoji: '🧪',
  },
  {
    id: 'spellbook' as const,
    name: 'Starlight Tome',
    description: 'Permanently boosts all spell damage by +4!',
    cost: 35,
    emoji: '📘',
  },
  {
    id: 'heart' as const,
    name: 'Heart Crystal',
    description: 'Permanently increases Max HP by +20 and heals you.',
    cost: 40,
    emoji: '💖',
  },
];

export function MerchantModal({ profile, onPurchase, onClose }: MerchantModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border-2 border-slate-700 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/90 px-5 py-4">
          <div>
            <h2 className="font-display text-xl font-bold text-amber-300">🦉 Owl Merchant</h2>
            <p className="text-xs text-slate-400">Spend coins won from battles!</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-3 py-1 text-xs font-extrabold text-amber-300">
              <Coins className="h-3.5 w-3.5" /> {profile.coins}
            </span>
            <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="space-y-3 p-5">
          {SHOP_ITEMS.map((item) => {
            const canAfford = profile.coins >= item.cost;
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-950/70 p-3.5"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-800 text-2xl">
                    {item.emoji}
                  </span>
                  <div>
                    <div className="font-display text-sm font-bold text-white">{item.name}</div>
                    <div className="text-xs text-slate-400">{item.description}</div>
                  </div>
                </div>
                <button
                  disabled={!canAfford}
                  onClick={() => {
                    chiptune.playSfx('coin');
                    onPurchase(item.id);
                  }}
                  className="shrink-0 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                >
                  {item.cost} 🪙
                </button>
              </div>
            );
          })}

          <div className="flex items-center justify-between rounded-xl bg-slate-800/60 px-3.5 py-2 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1">
              <Heart className="h-3.5 w-3.5 text-rose-400" /> Max HP: {profile.maxHp}
            </span>
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-sky-400" /> Spell Bonus: +{profile.spellPowerBonus}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
