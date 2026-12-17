// CrazyGames SDK v3 wrapper with safe fallbacks for local / other hosting.
// Docs: https://docs.crazygames.com/sdk/  (init, game, ad, data, user modules)
let sdk = null;
let ready = false;
let gameplayOn = false;
let loadingOn = false;
const listeners = { mute: [] };

export const SDK = {
  get available() { return ready; },
  async init() {
    try {
      if (window.CrazyGames && window.CrazyGames.SDK) {
        sdk = window.CrazyGames.SDK;
        await sdk.init();
        ready = sdk.environment !== 'disabled';
        if (ready && sdk.game && sdk.game.addSettingsChangeListener) {
          sdk.game.addSettingsChangeListener((s) => { if (s && 'muteAudio' in s) listeners.mute.forEach(f => f(!!s.muteAudio)); });
        }
      }
    } catch (e) { console.warn('[sdk] init failed', e); ready = false; }
    return ready;
  },
  get environment() { try { return sdk ? sdk.environment : 'local'; } catch (e) { return 'local'; } },
  get muted() { try { return !!(ready && sdk.game.settings && sdk.game.settings.muteAudio); } catch (e) { return false; } },
  onMuteChange(fn) { listeners.mute.push(fn); },
  isMobile() {
    try { if (ready && sdk.user && sdk.user.systemInfo) return sdk.user.systemInfo.device.type !== 'desktop'; } catch (e) { /* fall through */ }
    return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && !matchMedia('(pointer:fine)').matches);
  },
  loadingStart() { if (loadingOn) return; loadingOn = true; try { ready && sdk.game.loadingStart(); } catch (e) { /* noop */ } },
  loadingStop() { if (!loadingOn) return; loadingOn = false; try { ready && sdk.game.loadingStop(); } catch (e) { /* noop */ } },
  gameplayStart() { if (gameplayOn) return; gameplayOn = true; try { ready && sdk.game.gameplayStart(); } catch (e) { /* noop */ } },
  gameplayStop() { if (!gameplayOn) return; gameplayOn = false; try { ready && sdk.game.gameplayStop(); } catch (e) { /* noop */ } },
  happytime() { try { ready && sdk.game.happytime(); } catch (e) { /* noop */ } },
  completion(pct) { try { ready && sdk.game.reportGameCompletedPercentage && sdk.game.reportGameCompletedPercentage(Math.max(0, Math.min(100, Math.round(pct)))); } catch (e) { /* noop */ } },
  // type: 'midgame' | 'rewarded'. Resolves true if the ad finished (reward allowed), false otherwise.
  ad(type, { onStart } = {}) {
    return new Promise((resolve) => {
      if (!ready) { resolve(type === 'midgame'); return; }
      let done = false;
      const fin = (ok) => { if (done) return; done = true; resolve(ok); };
      try {
        sdk.ad.requestAd(type, {
          adStarted: () => { onStart && onStart(); },
          adFinished: () => fin(true),
          adError: () => fin(false),
        });
      } catch (e) { fin(false); }
      setTimeout(() => fin(false), 60000);
    });
  },
  // data module (persisted by CrazyGames for logged-in users; local otherwise)
  getItem(k) {
    try { if (ready && sdk.data) return sdk.data.getItem(k); } catch (e) { /* fall through */ }
    try { return localStorage.getItem(k); } catch (e) { return null; }
  },
  setItem(k, v) {
    try { if (ready && sdk.data) { sdk.data.setItem(k, v); return; } } catch (e) { /* fall through */ }
    try { localStorage.setItem(k, v); } catch (e) { /* ignore */ }
  },
};
