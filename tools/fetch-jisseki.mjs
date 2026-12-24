// 実績（jisseki.html）の元データを取ってきて、フォルダに置く。
//   node tools/fetch-jisseki.mjs <フォルダ>   → gyomu.csv / ledger.csv / cal.json / mk.json
// 日報・台帳(jisdata)とカレンダー(calsum)には PIN が要る：環境変数 JISSEKI_PIN（GitHub では Secrets）。PIN はリポジトリに書かない。
// 取ってきたデータ（お客様名・電話番号を含む）はコミットしない。作るのは集計後の jisseki.html だけ。
import fs from 'fs';
import path from 'path';

const DIR = process.argv[2] || '.';
const PIN = process.env.JISSEKI_PIN;
if (!PIN) { console.error('JISSEKI_PIN がありません'); process.exit(1); }
const JUCHU = 'https://script.google.com/macros/s/AKfycbybHVTvastbYdcePLc-WxDZtChBKtpcEPF7IYqMX4UPVs1TbfKnIhvnhlIJGtIfK8Y/exec';
const NIPPO = 'https://script.google.com/macros/s/AKfycbwDhQVpdoB_Dt92NXiCXHFHREWf8O1EVU8jY_YyHtPH8wg7pB4INrcf7bTnN0QN-TAL/exec';

const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
async function get(url, check) {
  for (let i = 1; i <= 3; i++) {
    try {
      const r = await fetch(url, { redirect: 'follow' });
      const t = await r.text();
      if (!r.ok) throw Error('HTTP ' + r.status);
      check(t);
      return t;
    } catch (e) {
      if (i === 3) throw Error(url.split('?')[0].slice(0, 60) + ' : ' + e.message);
      await new Promise(s => setTimeout(s, 5000 * i));
    }
  }
}
const isRows = t => { const a = JSON.parse(t); if (!Array.isArray(a) || a.length < 10) throw Error('データが取れない' + (a.error ? '（' + a.error + '）' : '')); };
const toCsv = t => JSON.parse(t).map(r => r.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join(String.fromCharCode(10));
const data = async what => toCsv(await get(`${NIPPO}?action=jisdata&what=${what}&pin=${encodeURIComponent(PIN)}`, isRows));
const isJsonArray = t => { const a = JSON.parse(t); if (!Array.isArray(a) || !a.length) throw Error('カレンダーが空'); };

fs.writeFileSync(path.join(DIR, 'gyomu.csv'), await data('gyomu'));
fs.writeFileSync(path.join(DIR, 'ledger.csv'), await data('ledger'));
fs.writeFileSync(path.join(DIR, 'cal.json'), await get(`${JUCHU}?action=calsum&pin=${encodeURIComponent(PIN)}&from=2026-02-01&to=${today}`, isJsonArray));

const mk = {};
for (let y = 2026, m = 2; `${y}-${String(m).padStart(2, '0')}` <= today.slice(0, 7); m === 12 ? (y++, m = 1) : m++) {
  const ym = `${y}-${String(m).padStart(2, '0')}`;
  const a = JSON.parse(await get(`${NIPPO}?action=mokuhyou&ym=${ym}`, t => JSON.parse(t)));
  mk[ym] = Object.fromEntries((a.staff || []).map(s => [s.name, Number(s.mikomi) || 0]));
}
fs.writeFileSync(path.join(DIR, 'mk.json'), JSON.stringify(mk));
console.log('取得しました', today);
