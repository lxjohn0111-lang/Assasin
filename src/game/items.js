// Item definitions: how they look, how they are held and what they do.
import * as THREE from 'three';
import { sculptMesh } from '../engine/sculpts.js';
import { ITEM_PALETTES } from '../sculpt/propbuilder.js';

// kind: melee | taser | throw | place | consume | tool | camera | rifle | key | pour
export const ITEMS = {
  hands: { name: 'Hands', icon: '✋', kind: 'push', illegal: false, pose: 'relaxed' },
  taser: { name: 'Taser', icon: '⚡', kind: 'taser', illegal: true, metal: true, pose: 'grip', rot: [Math.PI / 2, 0, 0], pos: [0, 0, 0.01], desc: 'Zap anyone within arm\'s reach. They nap for a while.' },
  pan: { name: 'Frying Pan', icon: '🍳', kind: 'melee', illegal: true, metal: true, pose: 'grip', rot: [0.2, 0, 0], pos: [0, 0, 0], desc: 'BONK. Knocks people out.' },
  wrench: { name: 'Wrench', icon: '🔧', kind: 'melee', illegal: true, metal: true, pose: 'grip', rot: [0.2, 0, 0], pos: [0, 0, 0], tool: true, desc: 'Loosens bolts. Also loosens people.' },
  screwdriver: { name: 'Screwdriver', icon: '🪛', kind: 'tool', illegal: false, metal: true, pose: 'grip', rot: [Math.PI / 2, 0, 0], pos: [0, 0, 0], desc: 'Unscrews things that should stay screwed.' },
  banana: { name: 'Banana', icon: '🍌', kind: 'consume', illegal: false, pose: 'hold', rot: [0.3, 0, 0], pos: [0, 0, 0], desc: 'Eat it. Keep the peel. You know what to do.' },
  peel: { name: 'Banana Peel', icon: '🟡', kind: 'place', illegal: false, pose: 'hold', rot: [0.3, 0, 0], pos: [0, 0, 0], desc: 'Place it where someone important will walk.' },
  poison: { name: 'Rat Poison', icon: '☠️', kind: 'tool', illegal: true, pose: 'hold', rot: [0, 0, 0], pos: [0, 0.01, 0], desc: 'Definitely not a seasoning.' },
  rocketfizz: { name: 'Rocket Fizz', icon: '🚀', kind: 'tool', illegal: false, pose: 'hold', rot: [0, 0, 0], pos: [0, 0.02, 0], desc: 'Extremely carbonated. Do not shake. Do not open.' },
  coin: { name: 'Coins', icon: '🪙', kind: 'throw', illegal: false, pose: 'hold', rot: [0, 0, 0], pos: [0, 0, 0], stack: true, desc: 'Throw to make a noise. Rich people can\'t resist.' },
  duck: { name: 'Rubber Duck', icon: '🦆', kind: 'throw', illegal: false, pose: 'hold', rot: [0, 0, 0], pos: [0, 0.02, 0], squeak: true, desc: 'Squeaks on impact. Irresistible distraction.' },
  fish: { name: 'Fish', icon: '🐟', kind: 'melee', illegal: false, pose: 'grip', rot: [Math.PI / 2, 0, 0], pos: [0, 0, 0], cats: true, desc: 'A wet slap. Cats will follow you anywhere.' },
  rifle: { name: 'Sniper Rifle', icon: '🎯', kind: 'rifle', illegal: true, metal: true, pose: 'grip', rot: [Math.PI / 2, 0, 0], pos: [0, 0.0, 0.05], desc: 'Long range. Loud. Not very oopsie.' },
  keycard: { name: 'Keycard', icon: '💳', kind: 'key', illegal: false, pose: 'hold', rot: [0, 0, 0], pos: [0, 0, 0], desc: 'Opens security doors.' },
  camera: { name: 'Camera', icon: '📸', kind: 'camera', illegal: false, pose: 'hold', rot: [Math.PI / 2, Math.PI, 0], pos: [0, 0, 0.02], desc: 'Selfies with your work. For the album.' },
  fuel: { name: 'Fuel Can', icon: '⛽', kind: 'tool', illegal: false, pose: 'grip', rot: [0, 0, 0], pos: [0, -0.02, 0], desc: 'Highly flammable. Highly useful.' },
  magnet: { name: 'Giant Magnet', icon: '🧲', kind: 'tool', illegal: false, metal: true, pose: 'grip', rot: [Math.PI / 2, 0, 0], pos: [0, 0, 0], desc: 'Attracts metal. And trouble.' },
  cloche: { name: 'Room Service', icon: '🍽️', kind: 'tool', illegal: false, pose: 'open', rot: [0, 0, 0], pos: [0, 0.03, 0], desc: 'Deliver it to someone hungry.' },
  cake: { name: 'Cake', icon: '🎂', kind: 'tool', illegal: false, pose: 'open', rot: [0, 0, 0], pos: [0, 0.03, 0], desc: 'A suspicious cake.' },
  pie: { name: 'Pie', icon: '🥧', kind: 'tool', illegal: false, pose: 'open', rot: [0, 0, 0], pos: [0, 0.03, 0], desc: 'Fresh pie.' },
};

const MESH_KIND = { coin: 'coin', pie: 'cake' };
export function itemModel(kind) {
  const k = MESH_KIND[kind] || kind;
  const g = new THREE.Group();
  if (k === 'hands') return g;
  const m = sculptMesh('item_' + k, ITEM_PALETTES[k]);
  m.castShadow = true;
  if (kind === 'coin') { // little stack
    for (let i = 0; i < 3; i++) { const c = sculptMesh('item_coin', ITEM_PALETTES.coin); c.position.set((i - 1) * 0.004, i * 0.008, 0); g.add(c); }
    return g;
  }
  g.add(m);
  return g;
}
export function itemName(kind) { return ITEMS[kind] ? ITEMS[kind].name : kind; }
