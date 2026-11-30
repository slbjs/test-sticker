// Adds WhatsApp sticker metadata (EXIF "WA" tag) to a WebP buffer.
import { randomUUID } from 'node:crypto';

export function addStickerMeta(webp, { pack = 'Sound Sticker', author = 'Bot', emojis = ['🔊'] } = {}) {
  const json = Buffer.from(JSON.stringify({
    'sticker-pack-id': randomUUID(),
    'sticker-pack-name': pack,
    'sticker-pack-publisher': author,
    emojis,
  }), 'utf8');

  const head = Buffer.from([0x49,0x49,0x2a,0x00,0x08,0x00,0x00,0x00,0x01,0x00,0x41,0x57,0x07,0x00,0x00,0x00,0x00,0x00,0x16,0x00,0x00,0x00]);
  head.writeUInt32LE(json.length, 14);
  const exif = Buffer.concat([head, json]);

  let body = Buffer.from(webp.subarray(12)); // after RIFF header
  const type = body.toString('ascii', 0, 4);
  const parts = [];
  if (type === 'VP8X') {
    body[8] |= 0x08; // EXIF flag
  } else {
    const vp = Buffer.alloc(18);
    vp.write('VP8X', 0, 'ascii'); vp.writeUInt32LE(10, 4);
    vp[8] = 0x08 | (type === 'VP8L' ? 0x10 : 0);
    // canvas size is unknown here, so read it from the VP8/VP8L bitstream
    let w = 512, h = 512;
    if (type === 'VP8 ') { w = body.readUInt16LE(14) & 0x3fff; h = body.readUInt16LE(16) & 0x3fff; }
    vp.writeUIntLE(w - 1, 12, 3); vp.writeUIntLE(h - 1, 15, 3);
    parts.push(vp);
  }
  parts.push(body);
  const ch = Buffer.alloc(8); ch.write('EXIF', 0, 'ascii'); ch.writeUInt32LE(exif.length, 4);
  parts.push(ch, exif);
  if (exif.length % 2) parts.push(Buffer.alloc(1));
  const data = Buffer.concat(parts);
  const riff = Buffer.alloc(12);
  riff.write('RIFF', 0, 'ascii'); riff.writeUInt32LE(4 + data.length, 4); riff.write('WEBP', 8, 'ascii');
  return Buffer.concat([riff, data]);
}
