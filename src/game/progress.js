// Meta progression: ranks, contracts, armory, wardrobe, album, oopsie collection, save data.
import { SDK } from '../engine/sdk.js';

export const RANKS = [
  { xp: 0, name: 'Intern Oopsie' },
  { xp: 800, name: 'Clumsy Rookie' },
  { xp: 2000, name: 'Banana Specialist' },
  { xp: 3800, name: 'Accident Artist' },
  { xp: 6200, name: 'Silent Sneezer' },
  { xp: 9200, name: 'Chief of Mishaps' },
  { xp: 13000, name: 'Calamity Agent' },
  { xp: 17500, name: 'Master of Oopsies' },
  { xp: 23000, name: 'Grand Catastrophe' },
  { xp: 30000, name: 'Legendary Oopsie' },
];
export function rankOf(xp) { let r = 0; for (let i = 0; i < RANKS.length; i++) if (xp >= RANKS[i].xp) r = i; return r; }
export function rankProgress(xp) {
  const r = rankOf(xp); const a = RANKS[r].xp, b = RANKS[r + 1] ? RANKS[r + 1].xp : a + 1;
  return { rank: r, name: RANKS[r].name, next: RANKS[r + 1] ? RANKS[r + 1].name : null, f: RANKS[r + 1] ? (xp - a) / (b - a) : 1, toNext: b - xp };
}

// The Gilded Club: the long-term goal. Topple every member to unmask the Chairman.
export const CONTRACTS = [
  { id: 'manor', name: 'Goldbottom Manor', target: 'goldbottom', targetName: 'Sir Reginald Goldbottom', blurb: 'Owns 40% of all monocles on Earth. Throwing a garden party in his own honour.', stars: 0, pay: 4000, place: 'Sunny countryside estate' },
  { id: 'yacht', name: 'The Money Pit', target: 'chad', targetName: 'Chad Cryptowski', blurb: 'Crypto bro. Bought a yacht with a coin he invented that morning. Hosting a deck party at night.', stars: 4, pay: 6000, place: 'Harbour, midnight' },
  { id: 'chalet', name: 'Snowpeak Chalet', target: 'baroness', targetName: 'Baroness Frostina von Bling', blurb: 'Owns the mountain. And the snow. Hates fun, loves hot tubs.', stars: 10, pay: 8000, place: 'Alpine ski chalet' },
  { id: 'tower', name: 'Gazillion Launch Day', target: 'gazillion', targetName: 'Mr. Gazillion', blurb: 'Chairman of the Gilded Club. Launching himself to his private moon today.', stars: 18, pay: 12000, place: 'Rooftop launch pad, sunset' },
];

export const ARMORY = [
  { id: 'taser', price: 0, rank: 0 },
  { id: 'coin', price: 0, rank: 0 },
  { id: 'banana', price: 350, rank: 0 },
  { id: 'duck', price: 600, rank: 1 },
  { id: 'camera', price: 500, rank: 1 },
  { id: 'fish', price: 900, rank: 2 },
  { id: 'screwdriver', price: 1200, rank: 3 },
  { id: 'wrench', price: 1500, rank: 3 },
  { id: 'rifle', price: 4000, rank: 4 },
];
export const LOADOUT_SLOTS = (rank) => 2 + (rank >= 2 ? 1 : 0) + (rank >= 5 ? 1 : 0);

export const OUTFITS = [
  { id: 'classic', name: 'Classic Mustard', price: 0, rank: 0, palette: {} },
  { id: 'midnight', name: 'Midnight Agent', price: 1500, rank: 1, palette: { cloth1: '#2b3550', cloth2: '#d8d2c4', accent: '#e8574a', pants: '#1f2230', belt: '#1a1c26' } },
  { id: 'flamingo', name: 'Flamingo', price: 2500, rank: 2, palette: { cloth1: '#ff7aa8', cloth2: '#fff1f6', accent: '#2b2b38', pants: '#3a2a3a', belt: '#e0507e' } },
  { id: 'mint', name: 'Mint Condition', price: 3000, rank: 3, palette: { cloth1: '#6fd3b6', cloth2: '#21424a', accent: '#ffd23f', pants: '#22333a', belt: '#2f7c6a' } },
  { id: 'detective', name: 'Old Detective', price: 3500, rank: 4, palette: { cloth1: '#8a6a4a', cloth2: '#ece2cc', accent: '#7a1f33', pants: '#3b3229', belt: '#4a3626' } },
  { id: 'disco', name: 'Disco Inferno', price: 5000, rank: 6, palette: { cloth1: '#ffd23f', cloth2: '#c94bff', accent: '#3ecfff', pants: '#ffffff', belt: '#c94bff' } },
  { id: 'golden', name: 'The Golden Oopsie', price: 0, rank: 9, special: 'All Gilded Club members toppled & max rank', palette: { cloth1: '#f2c14e', cloth2: '#2a2a33', accent: '#fff4c8', pants: '#e0a92e', belt: '#b8862a' } },
];
export const HATS = [
  { id: 'fedora', name: 'Fedora', price: 0, rank: 0 },
  { id: 'none', name: 'No Hat', price: 0, rank: 0 },
  { id: 'beanie', name: 'Beanie', price: 600, rank: 1 },
  { id: 'cap', name: 'Cap', price: 800, rank: 1 },
  { id: 'cowboy', name: 'Cowboy', price: 1800, rank: 3 },
  { id: 'tophat', name: 'Top Hat', price: 2600, rank: 4 },
  { id: 'chef', name: 'Toque', price: 2000, rank: 5 },
  { id: 'captain', name: 'Captain', price: 3000, rank: 6 },
  { id: 'crown', name: 'Crown', price: 0, rank: 8, special: 'Topple Mr. Gazillion' },
];

const KEY = 'oopsie_assassin_save_v1';
export function defaultSave() {
  return {
    v: 1, cash: 0, xp: 0, stars: {}, owned: { taser: true, coin: true }, loadout: ['taser', 'coin'],
    outfit: 'classic', hat: 'fedora', ownedOutfits: { classic: true }, ownedHats: { fedora: true, none: true },
    album: [], oopsies: {}, cats: {}, done: {}, best: {}, plays: 0, kills: 0,
    settings: { sens: 1, quality: 'auto', invert: false, music: 0.7, sfx: 1, fov: 72 },
    firstRun: true, tutorial: true, mastery: {},
  };
}
export class Save {
  constructor() { this.d = defaultSave(); }
  load() {
    try {
      const raw = SDK.getItem(KEY);
      if (raw) { const d = JSON.parse(raw); this.d = Object.assign(defaultSave(), d); this.d.settings = Object.assign(defaultSave().settings, d.settings || {}); }
    } catch (e) { console.warn('save load failed', e); }
    return this.d;
  }
  save() {
    try {
      let s = JSON.stringify(this.d);
      while (s.length > 600000 && this.d.album.length > 4) /* CrazyGames data module: 1 MB per player */ { this.d.album.shift(); s = JSON.stringify(this.d); }
      SDK.setItem(KEY, s);
    } catch (e) { console.warn('save failed', e); }
  }
  get rank() { return rankOf(this.d.xp); }
  totalStars() { return Object.values(this.d.stars).reduce((a, s) => a + Object.keys(s).length, 0); }
  missionStars(id) { return Object.keys(this.d.stars[id] || {}).length; }
  unlocked(c) { return this.totalStars() >= c.stars || this.d.done[c.id]; }
  completion() { // overall % for CrazyGames
    const totalCh = 40, oop = 24;
    const s = Math.min(totalCh, this.totalStars()) / totalCh, o = Math.min(oop, Object.keys(this.d.oopsies).length) / oop;
    const t = CONTRACTS.filter(c => this.d.done[c.id]).length / CONTRACTS.length;
    return (s * 0.45 + o * 0.25 + t * 0.3) * 100;
  }
}
