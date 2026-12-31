// Menjalankan aplikasi di Chrome server, lalu menyimpan video ke folder hasil/
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';

const KEY = process.env.GEMINI_API_KEY;
if (!KEY) throw Error('Secret GEMINI_API_KEY belum diisi');
const CF_ID = process.env.CF_ACCOUNT_ID, CF_TOKEN = process.env.CF_API_TOKEN;
if (!CF_ID || !CF_TOKEN) throw Error('Secret CF_ACCOUNT_ID / CF_API_TOKEN belum diisi');
const JUMLAH = Math.min(5, Math.max(1, +process.env.JUMLAH || 1));

const server = http.createServer((q, r) => {
  r.setHeader('content-type', 'text/html; charset=utf-8');
  r.end(fs.readFileSync('index.html'));
}).listen(8080);

const browser = await chromium.launch({
  channel: process.env.CHANNEL ?? 'chrome',
  args: ['--autoplay-policy=no-user-gesture-required'],
});
const context = await browser.newContext({ serviceWorkers: 'block' });
const riwayat = fs.existsSync('riwayat.json') ? fs.readFileSync('riwayat.json', 'utf8') : '[]';
await context.addInitScript(([key, riwayat]) => {
  localStorage.setItem('mv_keys', JSON.stringify([{ jenis: 'Gemini', nama: 'server', key }]));
  localStorage.setItem('mv_riwayat_topik', riwayat);
  sessionStorage.setItem('jkm_emergency_ok', '1');
}, [KEY, riwayat]);
if (process.env.UJI) await (await import('./uji-mock.mjs')).default(context);

// Gambar dibuat oleh Cloudflare Workers AI (menggantikan Pollinations)
await context.route(/image\.pollinations\.ai\/prompt\//, async route => {
  const u = new URL(route.request().url());
  const prompt = decodeURIComponent(u.pathname.split('/prompt/')[1]).slice(0, 2000);
  try {
    const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CF_ID.trim()}/ai/run/@cf/black-forest-labs/flux-1-schnell`, {
      method: 'POST',
      headers: { authorization: `Bearer ${CF_TOKEN.trim()}`, 'content-type': 'application/json' },
      body: JSON.stringify({ prompt, steps: 4, seed: +u.searchParams.get('seed') || 1 }),
      signal: AbortSignal.timeout(60000),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.result?.image) throw Error(`${res.status} ${JSON.stringify(j.errors || j).slice(0, 300)}`);
    await route.fulfill({ contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: Buffer.from(j.result.image, 'base64') });
  } catch (e) {
    console.log('Gambar Cloudflare gagal:', e.message);
    await route.abort();
  }
});

const page = await context.newPage();
page.on('pageerror', e => console.log('Error halaman:', e.message));
page.on('dialog', d => d.dismiss());
await page.goto('http://localhost:8080');
await page.waitForFunction(() => typeof buat === 'function');
await page.evaluate(() => { batchRunning = true; }); // cegah jadwal bawaan jalan dobel
await page.exposeFunction('lapor', t => console.log(t));
await page.evaluate(() => {
  let lama = '';
  setInterval(() => { const t = document.querySelector('#status')?.textContent; if (t && t !== lama) lapor(lama = t); }, 3000);
});

fs.mkdirSync('hasil', { recursive: true });
let jadi = 0;
for (let i = 0; i < JUMLAH; i++) {
  const ok = await page.evaluate(i => buat({ auto: true, slot: 'server-' + i }), i);
  if (!ok) { console.log('Gagal:', await page.locator('#status').textContent()); break; }
  const v = await page.evaluate(async () => {
    const x = (await getAllVideos()).sort((a, b) => a.id.localeCompare(b.id)).pop();
    const data = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(x.blob); });
    return { id: x.id, judul: x.judul, deskripsi: x.deskripsi, thumb: x.thumb.split(',')[1], data };
  });
  fs.writeFileSync(`hasil/${v.id}.mp4`, Buffer.from(v.data, 'base64'));
  fs.writeFileSync(`hasil/${v.id}.jpg`, Buffer.from(v.thumb, 'base64'));
  fs.writeFileSync(`hasil/${v.id}.txt`, `${v.judul}\n\n${v.deskripsi}\n`);
  jadi++;
}
fs.writeFileSync('riwayat.json', await page.evaluate(() => localStorage.getItem('mv_riwayat_topik') || '[]'));
await browser.close();
server.close();
console.log(`Video jadi: ${jadi} dari ${JUMLAH}`);
if (jadi < JUMLAH) process.exitCode = 1;
