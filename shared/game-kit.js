/*
 * game-kit.js — COPY-ONLY reference snippets. DO NOT import this file.
 *
 * Games in this repo are single self-contained HTML files with inline JS.
 * There is no build step and no module system. This file exists so you can
 * copy a correct implementation of the three things every game must get
 * right — DPR-scaled canvas, touch input with preventDefault, and a clamped
 * rAF loop — instead of rewriting (and mis-writing) them each time.
 *
 * Paste what you need inline into games/<name>/index.html and delete the rest.
 * If you find yourself editing the same snippet in every game, fix it HERE so
 * the next copy is correct — but never add a <script src=".../game-kit.js">.
 */

// --- DPR-scaled canvas -------------------------------------------------
// Returns { ctx, resize }. Call resize() on load and on resize/orientation.
// After resize, draw in CSS pixels; the transform handles device pixels.
function makeCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h, dpr };
  }
  return { ctx, resize };
}

// --- Touch/mouse pointer ------------------------------------------------
// Tracks a single active pointer in CSS pixels. Every handler preventDefaults
// so the page never scrolls or zooms. Returns a getter for the position.
function makePointer(canvas) {
  let p = null;
  const at = (e) => {
    const t = e.touches ? e.touches[0] : e;
    const r = canvas.getBoundingClientRect();
    return { x: t.clientX - r.left, y: t.clientY - r.top };
  };
  const down = (e) => { e.preventDefault(); p = at(e); };
  const move = (e) => { e.preventDefault(); if (p) p = at(e); };
  const up   = (e) => { e.preventDefault(); p = null; };
  canvas.addEventListener('touchstart', down, { passive: false });
  canvas.addEventListener('touchmove',  move, { passive: false });
  canvas.addEventListener('touchend',   up,   { passive: false });
  canvas.addEventListener('touchcancel', up,  { passive: false });
  canvas.addEventListener('mousedown', down);
  canvas.addEventListener('mousemove', move);
  window.addEventListener('mouseup', up);
  return () => p;
}

// --- Clamped requestAnimationFrame loop --------------------------------
// step(dt) receives seconds since the last frame, clamped so a backgrounded
// tab does not produce a huge jump. Returns a stop() function.
function makeLoop(step) {
  let last = performance.now(), running = true;
  function frame(now) {
    if (!running) return;
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    step(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return () => { running = false; };
}
