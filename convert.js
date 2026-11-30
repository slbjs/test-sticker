import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';

const run = (cmd, args) => new Promise((res, rej) => {
  const p = spawn(cmd, args); let out = '', err = '';
  p.stdout.on('data', d => out += d); p.stderr.on('data', d => err += d);
  p.on('error', rej);
  p.on('close', c => c === 0 ? res(out) : rej(new Error(`${cmd} failed: ${err.slice(-300)}`)));
});

export async function hasAudio(file) {
  const out = await run('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', file]);
  return out.trim().length > 0;
}

// Animated WebP, 512x512, transparent padding, shrinks until under maxBytes.
export async function toAnimatedWebp(input, output, { seconds = 8, maxBytes = 900_000 } = {}) {
  const ladder = [[15, 60], [12, 45], [10, 35], [8, 25], [6, 15]];
  for (const [fps, q] of ladder) {
    await run('ffmpeg', ['-y', '-i', input, '-t', String(seconds), '-an',
      '-vf', `fps=${fps},scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000`,
      '-c:v', 'libwebp_anim', '-loop', '0', '-quality', String(q), '-compression_level', '6', output]);
    const buf = await readFile(output);
    if (buf.length <= maxBytes) return buf;
  }
  throw new Error('Video is too complex to fit in a sticker. Send a shorter clip.');
}

// Mono Opus in Ogg, like a WhatsApp voice note.
export async function toOpus(input, output, seconds = 10) {
  await run('ffmpeg', ['-y', '-i', input, '-t', String(seconds), '-vn', '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-b:a', '32k', output]);
  return readFile(output);
}
