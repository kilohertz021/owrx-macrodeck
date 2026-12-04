import { deflateSync } from 'node:zlib';

// One vector model supplies the popup SVG and all Chrome PNG icon sizes.
const shapes = [
  { type: 'rect', x: 2, y: 2, width: 124, height: 124, radius: 26, fill: '#ffad24' },
  { type: 'circle', x: 64, y: 57, radius: 40, fill: '#112b40' },
  { type: 'circle', x: 64, y: 57, radius: 32, fill: '#48ead1' },
  { type: 'circle', x: 64, y: 57, radius: 25, fill: '#112b40' },
  { type: 'line', x: 64, y: 57, x2: 82, y2: 39, width: 9, fill: '#ffffff' },
  { type: 'circle', x: 64, y: 57, radius: 6, fill: '#ffffff' },
  ...[31, 58, 85].map(x => ({ type: 'rect', x, y: 105, width: 13, height: 8, radius: 3, fill: '#112b40' }))
];

function covers(shape, x, y) {
  if (shape.type === 'circle') return Math.hypot(x - shape.x, y - shape.y) <= shape.radius;
  if (shape.type === 'line') {
    const dx = shape.x2 - shape.x, dy = shape.y2 - shape.y;
    const t = Math.max(0, Math.min(1, ((x - shape.x) * dx + (y - shape.y) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - shape.x - dx * t, y - shape.y - dy * t) <= shape.width / 2;
  }
  const dx = Math.max(Math.abs(x - shape.x - shape.width / 2) - shape.width / 2 + shape.radius, 0);
  const dy = Math.max(Math.abs(y - shape.y - shape.height / 2) - shape.height / 2 + shape.radius, 0);
  return x >= shape.x && x <= shape.x + shape.width && y >= shape.y && y <= shape.y + shape.height && Math.hypot(dx, dy) <= shape.radius;
}
function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const length = Buffer.alloc(4), crc = Buffer.alloc(4);
  length.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}
function png(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const palette = shapes.map(shape => shape.fill.slice(1).match(/../g).map(value => parseInt(value, 16)));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const color = [0, 0, 0]; let covered = 0;
    for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) {
      const px = (x + (sx + .5) / 4) * 128 / size, py = (y + (sy + .5) / 4) * 128 / size;
      let index = -1;
      shapes.forEach((shape, candidate) => { if (covers(shape, px, py)) index = candidate; });
      if (index >= 0) { covered++; palette[index].forEach((value, channel) => { color[channel] += value; }); }
    }
    const offset = y * (size * 4 + 1) + 1 + x * 4;
    color.forEach((value, channel) => { raw[offset + channel] = covered ? Math.round(value / covered) : 0; });
    raw[offset + 3] = Math.round(255 * covered / 16);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4); header[8] = 8; header[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function svg() {
  const markup = shapes.map(s => s.type === 'circle' ? `<circle cx="${s.x}" cy="${s.y}" r="${s.radius}" fill="${s.fill}"/>` :
    s.type === 'line' ? `<path d="M${s.x} ${s.y}L${s.x2} ${s.y2}" stroke="${s.fill}" stroke-width="${s.width}" stroke-linecap="round"/>` :
    `<rect x="${s.x}" y="${s.y}" width="${s.width}" height="${s.height}" rx="${s.radius}" fill="${s.fill}"/>`).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">\n${markup}\n</svg>\n`;
}
export function iconArtifacts() {
  return new Map([...Object.entries({ 16: 16, 32: 32, 48: 48, 128: 128 }).map(([name, size]) => ['extension/icons/icon' + name + '.png', png(size)]), ['extension/icons/mark.svg', svg()]]);
}
