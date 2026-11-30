import makeWASocket, { useMultiFileAuthState, DisconnectReason, downloadMediaMessage, fetchLatestBaileysVersion } from '@whiskeysockets/baileys';
import pino from 'pino';
import qrcode from 'qrcode-terminal';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { hasAudio, toAnimatedWebp, toOpus } from './convert.js';
import { addStickerMeta } from './exif.js';

const logger = pino({ level: 'silent' });
const TMP = 'tmp';
const PACK = process.env.STICKER_PACK || 'Sound Sticker';
const AUTHOR = process.env.STICKER_AUTHOR || 'Sticker Bot';
await mkdir(TMP, { recursive: true });

const HELP = '👋 Send me a short video (up to 10 seconds) and I will send back a sticker and its sound.';
let queue = Promise.resolve(); // one job at a time

async function handleVideo(sock, msg) {
  const jid = msg.key.remoteJid;
  const id = randomUUID();
  const inFile = join(TMP, `${id}.mp4`), webpFile = join(TMP, `${id}.webp`), oggFile = join(TMP, `${id}.ogg`);
  try {
    await sock.sendMessage(jid, { react: { text: '⏳', key: msg.key } });
    const video = await downloadMediaMessage(msg, 'buffer', {}, { logger, reuploadRequest: sock.updateMediaMessage });
    await writeFile(inFile, video);

    const webp = addStickerMeta(await toAnimatedWebp(inFile, webpFile), { pack: PACK, author: AUTHOR });
    await sock.sendMessage(jid, { sticker: webp }, { quoted: msg });

    if (await hasAudio(inFile)) {
      const ogg = await toOpus(inFile, oggFile);
      await sock.sendMessage(jid, { audio: ogg, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: msg });
    }
    await sock.sendMessage(jid, { react: { text: '✅', key: msg.key } });
  } catch (e) {
    console.error(e);
    await sock.sendMessage(jid, { react: { text: '❌', key: msg.key } });
    await sock.sendMessage(jid, { text: `Sorry, that failed: ${e.message}` });
  } finally {
    await Promise.all([inFile, webpFile, oggFile].map(f => rm(f, { force: true })));
  }
}

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({ version, auth: state, logger, browser: ['Sticker Bot', 'Chrome', '1.0'] });

  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
    if (qr) { console.log('Scan this QR: WhatsApp > Linked devices > Link a device'); qrcode.generate(qr, { small: true }); }
    if (connection === 'open') console.log('Bot is online.');
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code === DisconnectReason.loggedOut) console.log('Logged out. Delete the auth folder and restart.');
      else start();
    }
  });

  sock.ev.on('messages.upsert', ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const msg of messages) {
      if (!msg.message || msg.key.fromMe) continue;
      const jid = msg.key.remoteJid;
      if (jid.endsWith('@g.us') || jid === 'status@broadcast') continue; // direct chats only
      if (msg.message.videoMessage) queue = queue.then(() => handleVideo(sock, msg));
      else sock.sendMessage(jid, { text: HELP });
    }
  });
}
start();
