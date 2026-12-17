// Input: keyboard (physical key codes => works on AZERTY too), mouse with pointer
// lock, wheel, and a touch layer (virtual stick + look pad + buttons).
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set(); this.pressed = new Set(); this.released = new Set();
    this.mouse = { dx: 0, dy: 0, down: [false, false, false], clicked: [false, false, false], wheel: 0 };
    this.locked = false; this.wantLock = false;
    this.touch = { enabled: false, move: { x: 0, y: 0 }, look: { dx: 0, dy: 0 }, buttons: {} };
    this.sensitivity = 1; this.invertY = false;
    this.enabled = true;
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); this.released.add(e.code); });
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse.down = [false, false, false]; });
    canvas.addEventListener('mousedown', (e) => {
      if (this.touch.enabled) return;
      if (this.wantLock && !this.locked && !this.lockFailed) { this.requestLock(); return; }
      this.mouse.down[e.button] = true;
      // no pointer lock available (e.g. a sandboxed frame): drag to look, a short click still acts
      if (this.wantLock && !this.locked && this.lockFailed) this._drag = { b: e.button, d: 0 };
      else this.mouse.clicked[e.button] = true;
    });
    window.addEventListener('mouseup', (e) => {
      this.mouse.down[e.button] = false;
      if (this._drag && this._drag.b === e.button) { if (this._drag.d < 8) this.mouse.clicked[e.button] = true; this._drag = null; }
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('mousemove', (e) => {
      if (this.locked) { this.mouse.dx += e.movementX || 0; this.mouse.dy += e.movementY || 0; }
      else if (this._drag) { const x = e.movementX || 0, y = e.movementY || 0; this._drag.d += Math.abs(x) + Math.abs(y); this.mouse.dx += x * 1.5; this.mouse.dy += y * 1.5; }
    });
    window.addEventListener('wheel', (e) => { this.mouse.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas; if (this.locked) this.everLocked = true;
      this.onLockChange && this.onLockChange(this.locked);
    });
    document.addEventListener('pointerlockerror', () => { this.locked = false; this._lockFail(); });
  }
  requestLock() {
    if (this.touch.enabled || this.lockFailed) return;
    if (!this.canvas.requestPointerLock) { this._lockFail(); return; }
    const plain = () => { try { const q = this.canvas.requestPointerLock(); if (q && q.catch) q.catch(() => this._lockFail()); } catch (e2) { this._lockFail(); } };
    try { const p = this.canvas.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(plain); } catch (e) { plain(); }
  }
  _lockFail() { if (this.lockFailed || this.everLocked) return; this.lockFailed = true; this.onLockFail && this.onLockFail(); } // a refusal after a working lock is transient (e.g. re-lock cooldown)
  exitLock() { if (document.pointerLockElement) document.exitPointerLock(); }
  down(...codes) { return this.enabled && codes.some(c => this.keys.has(c) || this.touch.buttons[c]); }
  hit(...codes) { return this.enabled && codes.some(c => this.pressed.has(c) || this.touch.buttons[c + '_hit']); }
  moveAxis() {
    let x = 0, y = 0;
    if (!this.enabled) return { x, y };
    if (this.down('KeyW', 'ArrowUp')) y += 1;
    if (this.down('KeyS', 'ArrowDown')) y -= 1;
    if (this.down('KeyA', 'ArrowLeft')) x -= 1;
    if (this.down('KeyD', 'ArrowRight')) x += 1;
    if (this.touch.enabled) { x += this.touch.move.x; y += this.touch.move.y; }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    return { x, y };
  }
  lookDelta() {
    let dx = this.mouse.dx * 0.0022 * this.sensitivity, dy = this.mouse.dy * 0.0022 * this.sensitivity;
    if (this.touch.enabled) { dx += this.touch.look.dx * 0.0055 * this.sensitivity; dy += this.touch.look.dy * 0.0055 * this.sensitivity; }
    if (this.invertY) dy = -dy;
    return { dx: this.enabled ? dx : 0, dy: this.enabled ? dy : 0 };
  }
  endFrame() {
    this.pressed.clear(); this.released.clear();
    this.mouse.dx = 0; this.mouse.dy = 0; this.mouse.wheel = 0; this.mouse.clicked = [false, false, false];
    this.touch.look.dx = 0; this.touch.look.dy = 0;
    for (const k of Object.keys(this.touch.buttons)) if (k.endsWith('_hit')) delete this.touch.buttons[k];
  }

  // ---------------------------------------------------------- touch UI
  enableTouch(root) {
    if (this.touch.enabled) return;
    this.touch.enabled = true;
    const el = document.createElement('div'); el.id = 'touch-ui';
    el.innerHTML = `
      <div class="tz-move"><div class="stick-base"><div class="stick-knob"></div></div></div>
      <div class="tz-look"></div>
      <div class="tbtns">
        <button data-k="MouseLeft" class="tb tb-use">USE</button>
        <button data-k="KeyE" class="tb tb-act">E</button>
        <button data-k="Space" class="tb tb-jump">⤒</button>
        <button data-k="KeyC" class="tb tb-crouch">⇩</button>
        <button data-k="KeyR" class="tb tb-snoop">👁</button>
        <button data-k="KeyQ" class="tb tb-swap">⟳</button>
      </div>`;
    root.appendChild(el);
    const base = el.querySelector('.stick-base'), knob = el.querySelector('.stick-knob');
    const mz = el.querySelector('.tz-move'), lz = el.querySelector('.tz-look');
    let moveId = null, lookId = null, mx0 = 0, my0 = 0, lx = 0, ly = 0;
    mz.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0]; moveId = t.identifier; mx0 = t.clientX; my0 = t.clientY;
      base.style.left = (mx0 - 60) + 'px'; base.style.top = (my0 - 60) + 'px'; base.classList.add('on'); e.preventDefault();
    }, { passive: false });
    lz.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; lookId = t.identifier; lx = t.clientX; ly = t.clientY; e.preventDefault(); }, { passive: false });
    window.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === moveId) {
          let dx = t.clientX - mx0, dy = t.clientY - my0; const l = Math.hypot(dx, dy), m = 50;
          if (l > m) { dx *= m / l; dy *= m / l; }
          knob.style.transform = `translate(${dx}px,${dy}px)`;
          this.touch.move.x = dx / m; this.touch.move.y = -dy / m;
          this.touch.buttons.ShiftLeft = l > 46;
        } else if (t.identifier === lookId) {
          this.touch.look.dx += t.clientX - lx; this.touch.look.dy += t.clientY - ly; lx = t.clientX; ly = t.clientY;
        }
      }
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === moveId) { moveId = null; this.touch.move.x = 0; this.touch.move.y = 0; knob.style.transform = ''; base.classList.remove('on'); this.touch.buttons.ShiftLeft = false; }
        if (t.identifier === lookId) lookId = null;
      }
    };
    window.addEventListener('touchend', end); window.addEventListener('touchcancel', end);
    el.querySelectorAll('.tb').forEach(b => {
      const k = b.dataset.k;
      b.addEventListener('touchstart', (e) => { this.touch.buttons[k] = true; this.touch.buttons[k + '_hit'] = true; if (k === 'MouseLeft') { this.mouse.clicked[0] = true; this.mouse.down[0] = true; } e.preventDefault(); e.stopPropagation(); }, { passive: false });
      b.addEventListener('touchend', (e) => { this.touch.buttons[k] = false; if (k === 'MouseLeft') this.mouse.down[0] = false; e.preventDefault(); }, { passive: false });
    });
    this.touchEl = el;
  }
  setTouchVisible(v) { if (this.touchEl) this.touchEl.style.display = v ? '' : 'none'; }
}
