// Downtown: the part of the old city where large buildings stand shoulder to shoulder. A place on the maps, not an area a gang can hold.
const X0 = -500, X1 = 500, Z0 = 100, Z1 = 1000, K = 60; // along the streets round it
export const DOWNTOWN = { id: '#downtown', name: 'Downtown', x: 0, z: 620, street: { x: 100, z: 60, h: 0 }, size: 'Ten blocks by nine', edge: [[X0 + K, Z0], [X1 - K, Z0], [X1, Z0 + K], [X1, Z1 - K], [X1 - K, Z1], [X0 + K, Z1], [X0, Z1 - K], [X0, Z0 + K]] };
export const inDowntown = (x, z, more = 0) => x > X0 - more && x < X1 + more && z > Z0 - more && z < Z1 + more;
const LIGHT = '#9fe8ff';
// its outline on a map; X, Y turn metres into the picture
export function drawDowntown(g, X, Y, px = 1, on = false) {
  g.save(); g.beginPath(); for (const [x, z] of DOWNTOWN.edge) g.lineTo(X(x), Y(z)); g.closePath(); g.lineJoin = 'round'; g.fillStyle = on ? 'rgba(159,232,255,.26)' : 'rgba(159,232,255,.13)'; g.fill(); g.lineWidth = 6.5 * px; g.strokeStyle = '#05080f'; g.stroke(); g.setLineDash([13 * px, 8 * px]); g.lineWidth = 3 * px; g.strokeStyle = on ? '#fff' : LIGHT; g.stroke(); g.restore();
}
export function nameDowntown(g, X, Y, size, font) { g.save(); g.font = `700 ${Math.round(size)}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = size * 0.3; g.strokeStyle = '#05080f'; g.fillStyle = LIGHT; g.strokeText('DOWNTOWN', X(DOWNTOWN.x), Y(DOWNTOWN.z)); g.fillText('DOWNTOWN', X(DOWNTOWN.x), Y(DOWNTOWN.z)); g.restore(); }
