# WhatsApp Sticker + Sound Bot

Send the bot a short video. It replies with:
1. an animated 512x512 WhatsApp sticker (with the WhatsApp sticker metadata), and
2. the video's sound as a voice note (Ogg Opus), sent right after.

It uses Baileys, an UNOFFICIAL WhatsApp Web library. Use a spare number, not your main one.
WhatsApp can restrict accounts that use unofficial automation.

## Setup
1. Install Node.js 20+ and FFmpeg (needs libwebp_anim and libopus):
   `ffmpeg -v error -encoders | grep -E "libwebp_anim|libopus"`
2. `npm install`
3. `npm start`
4. Scan the QR code: WhatsApp > Linked devices > Link a device.
5. From another phone, send the bot's number a video.

Session files are saved in `auth/`. Never share or commit that folder.
Optional env vars: STICKER_PACK, STICKER_AUTHOR.

## Hosting
Run it on a VPS, Raspberry Pi or home PC (needs FFmpeg and a persistent `auth/` folder).
Vercel and other serverless hosts do not work: the bot needs a long-running process.
