// Which cars stand in the house: the places on one side, every car on the other. A tap on a place, then a tap on a car.
let at = 0;
export function bays(el, { places, cars, mine, esc, set, go }) { // places: [{ name, id }], set(place, car or ''): puts it there
  if (go != null) at = go; at = Math.min(at, places.length - 1); const P = places[at], where = (id) => places.findIndex((p) => p.id === id), pic = (id) => (id ? `<img src="./models/pics/${id}.webp" alt="" loading="lazy">` : '<i></i>'), name = (id) => cars.find((c) => c.id === id)?.name || 'Empty';
  el.innerHTML = `<div class="spots">${places.map((p, i) => `<button data-p="${i}" class="${i === at ? 'sel' : ''}" aria-pressed="${i === at}">${pic(p.id)}<span><small>${p.name}</small>${esc(name(p.id))}</span></button>`).join('')}</div>
    <h4>Put here: ${P.name}</h4><div class="pickcar">${cars.map((c) => { const w = where(c.id), own = c.id === mine; return `<button data-c="${c.id}" class="${c.id === P.id ? 'sel' : ''}"${own ? ' disabled' : ''}>${pic(c.id)}<span>${esc(c.name)}${own ? '<small>In the middle, ready to drive</small>' : w >= 0 && w !== at ? `<small>Now at ${places[w].name.toLowerCase()}, they swap</small>` : ''}</span></button>`; }).join('')}<button data-c=""${P.id ? '' : ' class="sel"'}><i></i><span>Leave it empty</span></button></div>`;
  const again = (n) => { const box = el.parentElement, y = box.scrollTop, x = el.firstElementChild.scrollLeft; bays(el, { places: n || places, cars, mine, esc, set }); box.scrollTop = y; el.firstElementChild.scrollLeft = x; };
  if (go) { const q = el.querySelector('.spots .sel'); q.parentElement.scrollLeft = q.offsetLeft - q.parentElement.offsetLeft - 60; }
  el.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { at = +b.dataset.p; again(); })); el.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => again(set(at, b.dataset.c))));
}
