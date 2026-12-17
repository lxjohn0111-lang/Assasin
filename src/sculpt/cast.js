// The original cast of OOPSIE ASSASSIN. Shared by the bake tool (geometry) and
// the runtime (palettes, names, feature anchors).
import { M } from './charbuilder.js';

export const PALETTE_KEYS = ['skin', 'cloth1', 'cloth2', 'accent', 'pants', 'shoe', 'dark', 'gold', 'white', 'hair', 'lip', 'belt', 'x1', 'x2', 'sole', 'blush'];

export const DEFAULT_PALETTE = {
  skin: '#f1c6a2', cloth1: '#555b66', cloth2: '#f3efe6', accent: '#d94a3d', pants: '#30343e', shoe: '#3b2a22',
  dark: '#1b1416', gold: '#e8b54a', white: '#f6f4ef', hair: '#3a2a20', lip: '#e98a7f', belt: '#4a3226',
  x1: '#2a2a30', x2: '#c7a07c', sole: '#221c1a', blush: '#f19b8f',
};

// roughness, metalness, sheen-ish rim per material slot
export const MAT_PBR = {
  skin: [0.55, 0], cloth1: [0.82, 0], cloth2: [0.75, 0], accent: [0.6, 0], pants: [0.85, 0], shoe: [0.32, 0],
  dark: [0.7, 0], gold: [0.28, 1], white: [0.5, 0], hair: [0.55, 0], lip: [0.5, 0], belt: [0.45, 0],
  x1: [0.7, 0], x2: [0.7, 0], sole: [0.8, 0], blush: [0.6, 0],
};

export const SKIN_TONES = ['#f6d1b1', '#f1c6a2', '#e0ab80', '#c68b5f', '#9c6644', '#6f4630', '#ffd9c2'];

// Head anchor defaults (per-head overrides allowed)
export const EYE = { r: 0.07, x: 0.073, y: 0.255, mouthY: 0.108 };

// -------- body shapes (proportions) and outfits
const MALE = {};
const STOCKY = { bulk: 1.14, chestW: 0.215, belly: 1.15, thighR: 0.098 };
const ROUND = { belly: 1.7, hipW: 0.2, chestW: 0.2, legLen: 0.52, torsoLen: 0.45, armUp: 0.23, armLow: 0.21, stance: 0.115, thighR: 0.1 };
const SLIM = { chestW: 0.175, hipW: 0.16, belly: 0.75, legLen: 0.66, armR: 0.058, thighR: 0.085, shinR: 0.064 };
const FEMALE = { female: true, chestW: 0.165, hipW: 0.17, belly: 0.7, legLen: 0.63, torsoLen: 0.41, shoulderW: 0.185, armR: 0.054, thighR: 0.085, shinR: 0.06, stance: 0.1 };
const TALL = { legLen: 0.7, torsoLen: 0.46, chestW: 0.2, belly: 0.9 };

export const BODIES = {
  trench: { prop: MALE, outfit: { top: 'trench', legs: 'pants', cuff: M.BELT } },
  guard: { prop: STOCKY, outfit: { top: 'blazer', legs: 'pants', tie: 'tie', stripe: true, stripeMat: M.GOLD, badge: true, shirtCuff: true } },
  waiter: { prop: SLIM, outfit: { top: 'waiter', legs: 'pants' } },
  chef: { prop: { ...STOCKY, belly: 1.45 }, outfit: { top: 'chef', legs: 'pants', cuff: M.CLOTH1 } },
  gardener: { prop: MALE, outfit: { top: 'overalls', legs: 'pants' } },
  suit: { prop: MALE, outfit: { top: 'suit', legs: 'pants', tie: 'bow', shirtCuff: true, pocketSquare: true } },
  suitTie: { prop: TALL, outfit: { top: 'suit', legs: 'pants', tie: 'tie', shirtCuff: true } },
  dress: { prop: FEMALE, outfit: { top: 'suit_f', legs: 'dress', sleeves: 'short', pearls: true } },
  dressPlain: { prop: FEMALE, outfit: { top: 'suit_f', legs: 'dress', sleeves: 'short' } },
  smoking: { prop: ROUND, outfit: { top: 'smoking', legs: 'pants', shirtCuff: true, tie: 'bow' } },
  hoodie: { prop: { ...TALL, chestW: 0.22, bulk: 1.08 }, outfit: { top: 'hoodie', legs: 'shorts', cuff: M.CLOTH1 } },
  sailor: { prop: STOCKY, outfit: { top: 'sailor', legs: 'pants', sleeves: 'short' } },
  parka: { prop: { ...STOCKY, bulk: 1.2 }, outfit: { top: 'parka', legs: 'pants', cuff: M.WHITE } },
  fur: { prop: { ...FEMALE, belly: 1.0, hipW: 0.19 }, outfit: { top: 'fur', legs: 'dress', pearls: true, cuff: M.WHITE } },
  jumpsuit: { prop: MALE, outfit: { top: 'jumpsuit', legs: 'pants', cuff: M.ACCENT } },
  tux: { prop: { ...TALL, belly: 1.25 }, outfit: { top: 'tux', legs: 'pants', tie: 'bow', shirtCuff: true, pocketSquare: true } },
};

// -------- heads
export const HEADS = {
  agent: { shape: 'egg', nose: 'bulb', ears: 1.0 },
  guard: { shape: 'square', nose: 'big', chin: true, stubble: true, ears: 1.1 },
  guard2: { shape: 'pear', nose: 'bulb', stubble: true, ears: 1.0 },
  waiter: { shape: 'long', nose: 'pointy', ears: 0.9 },
  chef: { shape: 'round', nose: 'big', blush: true, ears: 1.0 },
  gardener: { shape: 'egg', nose: 'hook', ears: 1.2 },
  goldbottom: { shape: 'round', nose: 'big', blush: true, doubleChin: true, ears: 1.1, scale: 1.04 },
  chad: { shape: 'square', nose: 'button', chin: true, ears: 0.95 },
  baroness: { shape: 'long', nose: 'pointy', blush: true, ears: 0.85 },
  gazillion: { shape: 'pear', nose: 'hook', ears: 1.15, scale: 1.06 },
  guestA: { shape: 'egg', nose: 'button', ears: 1.0 },
  guestB: { shape: 'long', nose: 'bulb', ears: 0.95 },
  guestC: { shape: 'round', nose: 'pointy', blush: true },
  ladyA: { shape: 'egg', nose: 'button', blush: true, ears: 0.85 },
  ladyB: { shape: 'long', nose: 'pointy', blush: true, ears: 0.85 },
  ladyC: { shape: 'round', nose: 'button', blush: true, ears: 0.85 },
  dj: { shape: 'egg', nose: 'bulb', stubble: true },
  tech: { shape: 'long', nose: 'bulb' },
};

// -------- characters (body + head + attachments + palette)
export const CAST = {
  agent: {
    name: 'You', body: 'trench', head: 'agent', hair: 'slick', facial: 'none', hat: 'fedora', glasses: 'none', shoes: 'oxford', brows: 'thick', mouth: 'smile',
    palette: { skin: '#f0c39f', cloth1: '#d6a13f', cloth2: '#1d6b74', accent: '#e8574a', pants: '#363b49', shoe: '#5b3a25', hair: '#4a2f1f', x1: '#2c4a3a', belt: '#6b4228' },
  },
  guard: {
    name: 'Guard', body: 'guard', head: 'guard', hair: 'none', facial: 'chevron', hat: 'guardcap', glasses: 'none', shoes: 'boot', brows: 'angry', mouth: 'frown',
    palette: { skin: '#e3ae86', cloth1: '#b8322a', cloth2: '#f2efe8', accent: '#22222a', pants: '#24252c', shoe: '#16141a', hair: '#2a1d16', x1: '#b8322a' },
  },
  guard2: {
    name: 'Guard', body: 'guard', head: 'guard2', hair: 'none', facial: 'walrus', hat: 'guardcap', glasses: 'none', shoes: 'boot', brows: 'angry', mouth: 'line',
    palette: { skin: '#9c6644', cloth1: '#b8322a', cloth2: '#f2efe8', accent: '#22222a', pants: '#24252c', shoe: '#16141a', hair: '#1a1210', x1: '#b8322a' },
  },
  waiter: {
    name: 'Waiter', body: 'waiter', head: 'waiter', hair: 'side', facial: 'pencil', hat: 'none', glasses: 'none', shoes: 'oxford', brows: 'thin', mouth: 'smirk',
    palette: { skin: '#f6d1b1', cloth1: '#2a2a33', cloth2: '#f6f3ee', accent: '#c0392b', pants: '#1f1f26', shoe: '#141216', hair: '#1c1512' },
  },
  chef: {
    name: 'Chef', body: 'chef', head: 'chef', hair: 'none', facial: 'beard', hat: 'chef', glasses: 'none', shoes: 'oxford', brows: 'bushy', mouth: 'grin',
    palette: { skin: '#f1c6a2', cloth1: '#f7f5f0', cloth2: '#f7f5f0', accent: '#d8433a', pants: '#3b3f48', shoe: '#1c1a1c', hair: '#2d1e18' },
  },
  gardener: {
    name: 'Gardener', body: 'gardener', head: 'gardener', hair: 'none', facial: 'beard', hat: 'straw', glasses: 'none', shoes: 'boot', brows: 'bushy', mouth: 'smile',
    palette: { skin: '#e0ab80', cloth1: '#e0763a', cloth2: '#e0763a', x1: '#b65326', pants: '#3e6e9c', shoe: '#5a4030', hair: '#9d9690', accent: '#7d4b2a', x1hat: '#e6c66f' },
  },
  goldbottom: {
    name: 'Sir Reginald Goldbottom', body: 'smoking', head: 'goldbottom', hair: 'wisps', facial: 'handlebar', hat: 'tophat', glasses: 'monocle', shoes: 'oxford', brows: 'bushy', mouth: 'grin',
    palette: { skin: '#f6cfb0', cloth1: '#7a1f33', cloth2: '#f5f1e8', accent: '#e2b23c', pants: '#1d1b22', shoe: '#120f10', hair: '#f3f0ea', x1: '#151318', blush: '#f08c84' },
    target: true,
  },
  chad: {
    name: 'Chad Cryptowski', body: 'hoodie', head: 'chad', hair: 'spiky', facial: 'none', hat: 'none', glasses: 'shades', shoes: 'sneaker', brows: 'thick', mouth: 'smirk',
    palette: { skin: '#e9b48e', cloth1: '#ff4f9a', cloth2: '#ff4f9a', accent: '#ffd23f', pants: '#2f6fd6', shoe: '#f4f4f4', hair: '#f2d24b', white: '#ffffff' },
    target: true,
  },
  baroness: {
    name: 'Baroness Frostina von Bling', body: 'fur', head: 'baroness', hair: 'bun', facial: 'none', hat: 'furhat', glasses: 'none', shoes: 'heel', brows: 'thin', mouth: 'smirk', lashes: true,
    palette: { skin: '#fbe0cf', cloth1: '#6f45b0', cloth2: '#f4f1fb', accent: '#9fe3f7', pants: '#6f45b0', shoe: '#9fe3f7', hair: '#c3c7e6', x1: '#f6f3fb', lip: '#d8456f', white: '#f7f4fb' },
    target: true,
  },
  gazillion: {
    name: 'Mr. Gazillion', body: 'tux', head: 'gazillion', hair: 'none', facial: 'goatee', hat: 'crown', glasses: 'round', shoes: 'oxford', brows: 'angry', mouth: 'smirk',
    palette: { skin: '#ecc19c', cloth1: '#f4f1ea', cloth2: '#1b1b20', accent: '#e8b54a', pants: '#f4f1ea', shoe: '#e8b54a', hair: '#cfcfcf' },
    target: true,
  },
  guestA: {
    name: 'Guest', body: 'suit', head: 'guestA', hair: 'pompadour', facial: 'none', hat: 'none', glasses: 'none', shoes: 'oxford', brows: 'thick', mouth: 'smile',
    palette: { cloth1: '#2f4c7a', accent: '#c94b3a', pants: '#2b2f3a', hair: '#2b1c14' },
  },
  guestB: {
    name: 'Guest', body: 'suitTie', head: 'guestB', hair: 'side', facial: 'goatee', hat: 'none', glasses: 'round', shoes: 'oxford', brows: 'thin', mouth: 'line',
    palette: { cloth1: '#6b2d3d', accent: '#e2b23c', pants: '#2b2f3a', hair: '#7a4a2a' },
  },
  guestC: {
    name: 'Guest', body: 'suit', head: 'guestC', hair: 'wisps', facial: 'walrus', hat: 'none', glasses: 'none', shoes: 'oxford', brows: 'bushy', mouth: 'smile',
    palette: { cloth1: '#4d6b3a', accent: '#f0d36b', pants: '#2b2f3a', hair: '#cfc9c0' },
  },
  ladyA: {
    name: 'Guest', body: 'dress', head: 'ladyA', hair: 'bun', facial: 'none', hat: 'none', glasses: 'none', shoes: 'heel', brows: 'thin', mouth: 'smile', lashes: true,
    palette: { cloth1: '#1f8a8a', accent: '#e8b54a', hair: '#5a321c', shoe: '#1f8a8a', lip: '#d64a6a' },
  },
  ladyB: {
    name: 'Guest', body: 'dressPlain', head: 'ladyB', hair: 'bob', facial: 'none', hat: 'none', glasses: 'none', shoes: 'heel', brows: 'thin', mouth: 'smirk', lashes: true,
    palette: { cloth1: '#d1497a', accent: '#f4d06f', hair: '#1c1412', shoe: '#d1497a', lip: '#c2325c' },
  },
  ladyC: {
    name: 'Guest', body: 'dress', head: 'ladyC', hair: 'curly', facial: 'none', hat: 'none', glasses: 'round', shoes: 'heel', brows: 'thin', mouth: 'grin', lashes: true,
    palette: { cloth1: '#e3b23c', accent: '#2a2a33', hair: '#e07a3f', shoe: '#2a2a33', lip: '#c94b5a' },
  },
  sailor: {
    name: 'Deck Guard', body: 'sailor', head: 'guard', hair: 'none', facial: 'chevron', hat: 'captain', glasses: 'shades', shoes: 'boot', brows: 'angry', mouth: 'frown',
    palette: { skin: '#d9a07a', cloth1: '#f4f4f2', cloth2: '#f4f4f2', accent: '#1f3a6b', x1: '#e8b54a', pants: '#1f3a6b', shoe: '#111114', hair: '#1a1210' },
  },
  dj: {
    name: 'DJ', body: 'hoodie', head: 'dj', hair: 'curly', facial: 'none', hat: 'headphones', glasses: 'shades', shoes: 'sneaker', brows: 'thick', mouth: 'grin',
    palette: { skin: '#6f4630', cloth1: '#2b2b38', cloth2: '#2b2b38', accent: '#28e0c8', pants: '#3b3b48', shoe: '#28e0c8', hair: '#140e0c', x1: '#28e0c8' },
  },
  parkaGuard: {
    name: 'Lodge Guard', body: 'parka', head: 'guard2', hair: 'none', facial: 'walrus', hat: 'beanie', glasses: 'goggles', shoes: 'boot', brows: 'angry', mouth: 'line',
    palette: { skin: '#f0c4a2', cloth1: '#2e5aa8', cloth2: '#2e5aa8', x1: '#c0392b', white: '#f4f1ea', pants: '#20283a', shoe: '#3a2a20', hair: '#cfc9c0', x2: '#e8b54a' },
  },
  skier: {
    name: 'Ski Instructor', body: 'jumpsuit', head: 'chad', hair: 'fringe', facial: 'none', hat: 'none', glasses: 'goggles', shoes: 'boot', brows: 'thin', mouth: 'grin',
    palette: { skin: '#f3c8a8', cloth1: '#ff6b3d', cloth2: '#ff6b3d', accent: '#ffe066', pants: '#ff6b3d', shoe: '#2a2a33', hair: '#a4572a', x2: '#2a2a33' },
  },
  silverGuard: {
    name: 'Tower Guard', body: 'jumpsuit', head: 'guard', hair: 'none', facial: 'none', hat: 'helmet', glasses: 'none', shoes: 'boot', brows: 'angry', mouth: 'frown',
    palette: { skin: '#c68b5f', cloth1: '#b9c2cf', cloth2: '#b9c2cf', accent: '#ff4f6d', pants: '#b9c2cf', shoe: '#2a2e36', x1: '#d4dbe4', belt: '#3a3f4a' },
  },
  tech: {
    name: 'Technician', body: 'jumpsuit', head: 'tech', hair: 'side', facial: 'none', hat: 'none', glasses: 'goggles', shoes: 'boot', brows: 'thin', mouth: 'o',
    palette: { skin: '#f1c6a2', cloth1: '#f2f2f2', cloth2: '#f2f2f2', accent: '#3d8bff', pants: '#f2f2f2', shoe: '#3d8bff', hair: '#6b3e26', x2: '#3d8bff' },
  },
};

export const CATS = {
  muffins: { name: 'Mr. Muffins', stripes: true, fat: 1.15, palette: { cloth1: '#f0a24a', cloth2: '#fff4e2', x1: '#c56a1f', accent: '#d8433a', lip: '#f3a0a6' } },
  duchess: { name: 'Duchess', stripes: false, fat: 1.05, fluffy: true, palette: { cloth1: '#9aa3ad', cloth2: '#eef0f2', x1: '#6c7580', accent: '#7f4fd6', lip: '#f3a0a6' } },
  moonpie: { name: 'Sir Moonpie', stripes: false, fat: 1.2, fluffy: true, palette: { cloth1: '#f6f3ee', cloth2: '#ffffff', x1: '#d9d2c6', accent: '#e8b54a', lip: '#f3a0a6' } },
  noodle: { name: 'Noodle', stripes: false, fat: 0.95, palette: { cloth1: '#2a2a30', cloth2: '#f4f4f4', x1: '#111', accent: '#ffd23f', lip: '#f3a0a6' } },
};
