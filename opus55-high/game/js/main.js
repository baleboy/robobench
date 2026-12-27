import { render, camera, scene, THREE, quality, resize } from './engine/gfx.js';
import { tick } from './engine/seq.js';
const Q = new URLSearchParams(location.search);
let last = performance.now(), paused = false, slow = 0, n = 0, settle = 240;
const pv = document.createElement('div'); pv.className = 'pause u'; pv.innerHTML = 'PAUSE<small>P — RESUME</small>'; document.getElementById('stage').append(pv);
const setPause = p => { paused = p; pv.style.display = p ? 'grid' : 'none'; import('./engine/audio.js').then(a => a.A.pause(p)); };
addEventListener('keydown', e => { if (e.code === 'KeyP' && window.VY.at) setPause(!paused); });
document.addEventListener('visibilitychange', () => { if (document.hidden && window.VY.at && !paused) setPause(true); });
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (paused) return;
  tick(Math.min(raw, .05)); render();
  // drop internal resolution on machines that cannot hold ~45 fps
  if (settle > 0) settle--; else { n++; if (raw > 1 / 42) slow++; if (n >= 120) { if (slow > 70 && quality.scale > .5) { quality.scale -= .14; resize(); settle = 60; } n = slow = 0; } }
}
requestAnimationFrame(loop);
window.VY = { camera, scene, THREE, ready: true };
if (!Q.has('dev')) import('./flow.js').then(m => m.start(Q));
