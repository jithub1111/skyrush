// Skyrush as an app: install to the home screen, full screen while driving, sharing the game's address.
const $ = (id) => document.getElementById(id), UA = navigator.userAgent;
export const IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
export const installed = () => navigator.standalone === true || ['fullscreen', 'standalone', 'minimal-ui'].some((m) => matchMedia(`(display-mode:${m})`).matches && !document.fullscreenElement);
let ask = null, box = null;

// web: running on the public website; site: its address
export function setupApp({ web, site, profile }) {
  const inst = $('mInst'), share = $('mShare'), url = web ? location.origin + location.pathname : site;
  if (web && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; draw(); }); addEventListener('appinstalled', () => { ask = null; draw(true); });
  const draw = (done) => { inst.style.display = done || installed() ? 'none' : ''; }; draw();
  inst.onclick = async () => {
    if (!web) { window.open(site + '#install', '_blank', 'noopener'); return; }
    if (ask) { const e = ask; ask = null; e.prompt(); await e.userChoice.catch(() => {}); return; }
    help(IOS ? ['Tap the Share button of Safari (the square with the arrow).', 'Choose <b>Add to Home Screen</b>, then <b>Add</b>.', 'Open Skyrush from its new icon. It fills the whole screen.']
      : ['Tap the <b>⋮</b> menu of Chrome, at the top right.', 'Choose <b>Add to Home screen</b>, then <b>Install</b>.', 'Open Skyrush from its new icon. It fills the whole screen.']);
  };
  share.onclick = async () => {
    if (navigator.share) { try { await navigator.share({ title: 'Skyrush', text: 'Play Skyrush, a stunt racing game. It runs right from the link.', url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const say = (t) => { const s = share.querySelector('small'), o = s.dataset.o ||= s.textContent; s.textContent = t; clearTimeout(say.t); say.t = setTimeout(() => (s.textContent = o), 6000); };
    try { await navigator.clipboard.writeText(url); say('Link copied'); } catch { say(url); }
  };
  if (web && location.hash === '#install') { try { history.replaceState(null, '', location.pathname); } catch { } if (!installed()) setTimeout(() => !ask && inst.onclick(), 2500); }
}

function help(steps) {
  if (!box) { box = document.createElement('div'); box.id = 'instBox'; document.body.append(box); box.onclick = (e) => { if (e.target === box || e.target.tagName === 'BUTTON') box.className = ''; }; }
  box.innerHTML = `<div class="panel" role="dialog" aria-label="Install Skyrush"><h2>Install Skyrush</h2><ol>${steps.map((s) => `<li>${s}</li>`).join('')}</ol><button class="pri">Got it</button></div>`; box.className = 'on';
}

// hide the browser's bars while driving. Browsers only allow it right after a tap; the installed app has no bars to begin with
export function fillScreen(on) {
  const d = document, r = d.documentElement; if (!on || d.fullscreenElement || d.webkitFullscreenElement || installed() || !matchMedia('(pointer:coarse)').matches) return;
  try { (r.requestFullscreen || r.webkitRequestFullscreen)?.call(r, { navigationUI: 'hide' })?.catch?.(() => {}); } catch { }
}
