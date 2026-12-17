// Boot: CrazyGames SDK → load baked sculpts → straight into gameplay.
import { SDK } from './engine/sdk.js';
import { loadSculpts } from './engine/sculpts.js';
import { audio } from './engine/audio.js';
import { setAniso } from './engine/textures.js';
import { Game } from './game/game.js';
import { CONTRACTS } from './game/progress.js';

const fill = document.getElementById('boot-fill');
const tip = document.getElementById('boot-tip');
const tips = ['Polishing monocles...', 'Waxing banana peels...', 'Loosening chandeliers...', 'Teaching cats to judge you...', 'Shaking the Rocket Fizz...'];
let ti = 0; const tipT = setInterval(() => { tip.textContent = tips[++ti % tips.length]; }, 1400);
const setP = (f) => { fill.style.width = Math.round(f * 100) + '%'; };

// iOS: resume audio on touchend; block text selection / context menu
document.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('keydown', (e) => { if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); });

async function boot() {
  // the SDK preloads the player's cloud save during init, so the meshes load meanwhile
  const sdkInit = SDK.init().then(() => SDK.loadingStart());
  setP(0.05);
  const fonts = document.fonts ? Promise.all([document.fonts.load('40px "Lilita One"'), document.fonts.load('800 16px Nunito')]).catch(() => {}) : Promise.resolve();
  await loadSculpts((f) => setP(0.05 + f * 0.8));
  await fonts;
  await sdkInit; // progress must come from the CrazyGames data module, never a stale local copy
  audio.init();
  audio.setSdkMuted(SDK.muted);
  SDK.onMuteChange((m) => audio.setSdkMuted(m));
  const game = new Game(document.getElementById('app'));
  window.__game = game;
  game.mobile = SDK.isMobile();
  if (game.mobile) document.body.classList.add('mobile');
  const d = game.save.load();
  setAniso(game.renderer.renderer.capabilities.getMaxAnisotropy() >= 8 ? 8 : 4);
  if (d.settings.quality !== 'auto') game.renderer.setQuality(d.settings.quality);
  else if (game.mobile) game.renderer.setQuality('medium');
  audio.setMusicVolume(d.settings.music);
  setP(0.9);
  // land directly in gameplay: the next contract the player hasn't finished (or the latest unlocked)
  const avail = CONTRACTS.filter(c => game.missions()[c.id] && game.save.unlocked(c));
  const next = avail.find(c => !d.done[c.id]) || avail[avail.length - 1] || CONTRACTS[0];
  await game.loadMission(next.id);
  setP(1);
  game.start();
  SDK.loadingStop();
  clearInterval(tipT);
  const boot = document.getElementById('boot');
  boot.classList.add('out'); setTimeout(() => boot.remove(), 700);
  window.__ready = true;
}
boot().catch((e) => { console.error(e); tip.textContent = 'Something went wrong: ' + e.message; });
