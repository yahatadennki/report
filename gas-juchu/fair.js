// ===== フェア来店記録（fair.html から使う） =====
// 受注日報SSの「フェア来店記録」シートに1来店1行。並びは店のExcel（2026年度フェア.xlsx）に合わせる。
// 予定（日時・担当）が入っていれば、その担当のGoogleカレンダーに予定を入れる（変えたら直す・消したら消す）。
const FAIR_SHEET_NAME = 'フェア来店記録';
const FAIR_HEADERS = ['来店日', '№', '区域', 'MD', '名前', 'ﾊﾟﾅｶｰﾄﾞ入会', 'パナカード用紙記入', '内容',
  'クレジット', '現金', '予定日', 'ｶﾞﾗﾎﾟﾝ', '受付', '時刻', '住所', '電話番号', 'マスタ', '送信ID', '顧客コード', 'カード区分',
  '予定担当', '予定日時', '予定時間', '予定の内容', 'カレンダーID', '記念品', '買い物', '領収済', 'ハンバーグ'];
const FAIR_COL_ID = 18;
const FAIR_STAFF_MAIL = {
  '高山': 'yawata51@gmail.com', '伊藤': 'yahata.itou@gmail.com', '服部': 'yahata.hattori@gmail.com',
  '石橋': 'yahata.ishibashi@gmail.com', '角井': 'yahata.kakui@gmail.com', '北沢': 'yahata.kitazawa@gmail.com',
  '宇留野': 'yahata.uruno@gmail.com'
};
const FAIR_KU = { 1: '①', 2: '②', 3: '③', 4: '④', 5: '⑤', 6: '⑥', 7: '⑦', 8: '⑧', 9: '⑨' };

// ===== フェアのスプレッドシート（受注日報とは別のファイル）=====
// 初めて使うときに「フェア記録」を受注日報と同じフォルダに作り、受注日報にあったフェアのシートを写す。
// 写した元のシートは消さずに「（移した）〜」にして隠す。
const FAIR_SS_PROP = 'FAIR_SS_ID';
const FAIR_MOVE_SHEETS = ['フェア来店記録', 'フェア配達記念品', 'フェア基本情報', 'フェア売上'];
let fairSSCache_ = null;
function fairSS_() {
  if (fairSSCache_) return fairSSCache_;
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty(FAIR_SS_PROP);
  if (!id) {
    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      id = props.getProperty(FAIR_SS_PROP);
      if (!id) {
        const src = SpreadsheetApp.getActiveSpreadsheet();
        const ss = SpreadsheetApp.create('フェア記録（ヤハタ電機）');
        try {
          const file = DriveApp.getFileById(ss.getId());
          const par = DriveApp.getFileById(src.getId()).getParents();
          if (par.hasNext()) file.moveTo(par.next());
        } catch (e) {}
        const blank = ss.getSheets()[0];
        FAIR_MOVE_SHEETS.forEach(function(n) {
          const o = src.getSheetByName(n);
          if (!o) return;
          o.copyTo(ss).setName(n);
          o.setName('（移した）' + n);
          o.hideSheet();
        });
        if (ss.getSheets().length > 1) ss.deleteSheet(blank);
        id = ss.getId();
        props.setProperty(FAIR_SS_PROP, id);
      }
    } finally { lock.releaseLock(); }
  }
  fairSSCache_ = SpreadsheetApp.openById(id);
  return fairSSCache_;
}

function fairSheet_() {
  const ss = fairSS_();
  const old = ss.getSheetByName('フェア来店');           // 試作で作った空シートは片付ける
  if (old && old.getLastRow() <= 1) ss.deleteSheet(old);
  let sh = ss.getSheetByName(FAIR_SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(FAIR_SHEET_NAME);
    sh.appendRow(FAIR_HEADERS);
    sh.setFrozenRows(1);
    sh.getRange('A:A').setNumberFormat('yyyy/mm/dd');
    sh.setColumnWidth(5, 120); sh.setColumnWidth(8, 320);
  }
  // 見出しが足りなければ足す（列を増やしたとき用）
  const head = sh.getRange(1, 1, 1, FAIR_HEADERS.length).getValues()[0];
  if (head.join('|') !== FAIR_HEADERS.join('|')) {
    sh.getRange(1, 1, 1, FAIR_HEADERS.length).setValues([FAIR_HEADERS]).setFontWeight('bold').setBackground('#ffff00');
    ['K', 'N', 'P', 'V'].forEach(function(c) { sh.getRange(c + ':' + c).setNumberFormat('@'); });
  }
  return sh;
}

function fairJson_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function fairYmd_(v) {
  return (v instanceof Date) ? Utilities.formatDate(v, 'Asia/Tokyo', 'yyyy-MM-dd') : String(v || '').replace(/\//g, '-');
}
const FAIR_CHK = function(b) { return b ? '✓' : ''; };

// 「12/5(金) 14:00 工事」のような見やすい予定の文
function fairPlanText_(d) {
  if (!d.planDate) return d.planWhat || '';
  const p = d.planDate.split('-').map(Number);
  const dt = new Date(p[0], p[1] - 1, p[2]);
  return p[1] + '/' + p[2] + '(' + '日月火水木金土'[dt.getDay()] + ')' + (d.planTime ? ' ' + d.planTime : '') +
    (d.planWhat ? ' ' + d.planWhat : '') + (d.planStaff ? '（' + d.planStaff + '）' : '');
}

// doGet から呼ぶ。action=fairList&date=YYYY-MM-DD → その日の来店一覧
function fairGet_(e) {
  const p = (e && e.parameter) || {};
  if (p.action === 'fairMasterHead') {   // 顧客マスタの見出し（列の確認用・読むだけ）
    const s = SpreadsheetApp.openById(CUSTOMER_MASTER_SS_ID);
    const m = s.getSheetByName('顧客マスタ') || s.getSheetByName('顧客ﾏｽﾀ');
    return fairJson_(m.getRange(1, 1, 1, Math.min(m.getLastColumn(), 20)).getDisplayValues()[0]);
  }
  if (p.action === 'fairSheetUrl') {     // 記録シートを開くボタン用
    const sh = fairSheet_();
    return fairJson_({ url: sh.getParent().getUrl() + '#gid=' + sh.getSheetId() });
  }
  if (p.action === 'fairInfo') return fairInfoGet_();
  if (p.action === 'fairUriage') return fairUriage_();
  if (p.action === 'fairNippo') return fairJson_(fairNippo_());
  if (p.action === 'fairFillCard' && p.pin === '4926') return fairFillCard_(JSON.parse(p.items || '[]'));
  const g = giftGet_(p); if (g) return g;
  if (p.action !== 'fairList') return null;
  const date = String(p.date || Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd'));
  const sh = fairSheet_();
  const lr = sh.getLastRow();
  if (lr < 2) return fairJson_([]);
  const rows = sh.getRange(2, 1, lr - 1, FAIR_HEADERS.length).getDisplayValues();
  const out = [];
  rows.forEach(function(r) {
    if (fairYmd_(r[0]) !== date) return;
    const dt = String(r[21] || '').split(' ');
    out.push({
      date: date, no: r[1], area: r[2], md: !!r[3], name: r[4], panaJoin: !!r[5], panaForm: !!r[6],
      memo: r[7], credit: !!r[8], cash: !!r[9], plan: r[10], garapon: r[11], staff: r[12], time: r[13],
      address: r[14], tel: r[15], inMaster: r[16] === '○', id: r[17], code: r[18], card: r[19],
      planStaff: r[20], planDate: dt[0] || '', planTime: dt[1] || '', planHours: r[22], planWhat: r[23], calOk: !!r[24], notGiven: r[25] === '未渡し', noGift: r[25] === '対象外', kaimono: r[26] || '', paid: r[27] === '領収済', ham: r[28] === 'ハンバーグ'
    });
  });
  return fairJson_(out);
}

// カード区分だけ後から埋める（空のときだけ・他の列は触らない）
function fairFillCard_(items) {
  const sh = fairSheet_(), lr = sh.getLastRow(), done = [];
  items.forEach(function(it) {
    const hit = lr >= 2 ? sh.getRange(2, FAIR_COL_ID, lr - 1, 1).createTextFinder(String(it.id)).matchEntireCell(true).findNext() : null;
    if (hit && !sh.getRange(hit.getRow(), 20).getDisplayValue()) { sh.getRange(hit.getRow(), 20).setValue(it.card); done.push(it.id); }
  });
  return fairJson_({ ok: true, done: done });
}

// カレンダーの予定を消す（見つからなければ何もしない）
function fairCalDelete_(staff, eventId) {
  if (!eventId) return;
  try {
    const cal = CalendarApp.getCalendarById(FAIR_STAFF_MAIL[staff] || '');
    const ev = cal && cal.getEventById(eventId);
    if (ev) ev.deleteEvent();
  } catch (e) { console.log('fair cal delete: ' + e); }
}

// カレンダーに予定を入れる。戻り値 { id, msg }
function fairCalCreate_(d) {
  const mail = FAIR_STAFF_MAIL[d.planStaff];
  if (!mail) return { id: '', msg: 'nostaff' };
  const cal = CalendarApp.getCalendarById(mail);
  if (!cal) return { id: '', msg: 'nocal' };
  const m = String(d.area || '').match(/(\d+)\s*区/);
  const title = (d.paid ? '領収済】' : '') + '🎪' + (m ? (FAIR_KU[Number(m[1])] || '') : '') + d.name + ' 様' + (d.planWhat ? ' - ' + d.planWhat : '');
  const desc = ['【フェア来店】 ' + String(d.date || '').replace(/-/g, '/') + ' 受付 ' + (d.staff || '')];
  if (d.tel) desc.push('【電話】 ' + d.tel);
  if (d.card) desc.push('【カード】 ' + d.card);
  if (d.kaimono) desc.push('【買い物】 ' + d.kaimono);
  if (d.paid) desc.push('【お代】 領収済（店でお支払い済み）');
  if (d.memo) desc.push('【内容】 ' + d.memo);
  const opt = { location: d.address || '', description: desc.join('\n') };
  const p = d.planDate.split('-').map(Number);
  let ev;
  if (d.planTime) {
    const t = d.planTime.split(':').map(Number);
    const st = new Date(p[0], p[1] - 1, p[2], t[0], t[1]);
    const h = parseFloat(d.planHours) || 1;
    ev = cal.createEvent(title, st, new Date(st.getTime() + h * 3600000), opt);
  } else {
    ev = cal.createAllDayEvent(title, new Date(p[0], p[1] - 1, p[2]), opt);   // 時刻なし＝終日
  }
  return { id: ev.getId(), msg: 'ok' };
}

// doPost から呼ぶ。fairVisit＝追加（同じ送信IDなら上書き＝あとから変更）／fairDelete＝取消
function fairPost_(data) {
  if (data && data.action === 'fairInfoSave') return fairInfoSave_(data);
  if (data && data.action === 'fairNippoSave') return fairJson_(fairNippoSave_(data));
  if (data && (data.action === 'fairGift' || data.action === 'fairGiftDelete')) return giftPost_(data);
  if (!data || (data.action !== 'fairVisit' && data.action !== 'fairDelete')) return null;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = fairSheet_();
    const lr = sh.getLastRow();
    const sid = String(data.id || '');
    const hit = (sid && lr >= 2)
      ? sh.getRange(2, FAIR_COL_ID, lr - 1, 1).createTextFinder(sid).matchEntireCell(true).findNext()
      : null;
    const old = hit ? sh.getRange(hit.getRow(), 1, 1, FAIR_HEADERS.length).getDisplayValues()[0] : null;

    if (data.action === 'fairDelete') {
      if (hit) {
        fairCalDelete_(old[20], old[24]);
        sh.deleteRow(hit.getRow());
      }
      return fairJson_({ ok: true });
    }

    const date = data.date || Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
    data.date = date;
    let row, no;
    if (hit) {
      row = hit.getRow();
      no = old[1];
    } else {
      // №＝その日の何組目か
      no = 1;
      if (lr >= 2) {
        const v = sh.getRange(2, 1, lr - 1, 2).getValues();
        v.forEach(function(r) { if (fairYmd_(r[0]) === date) no = Math.max(no, Number(r[1] || 0) + 1); });
      }
      row = lr + 1;
    }

    // ---- カレンダー ----
    const planDT = data.planDate ? (data.planDate + (data.planTime ? ' ' + data.planTime : '')) : '';
    const sig = [data.planStaff || '', planDT, data.planHours || '', data.planWhat || '', data.name || '', data.area || '', data.paid ? '領収済' : ''].join('|');
    const oldSig = old ? [old[20], old[21], old[22], old[23], old[4], old[2], old[27] || ''].join('|') : '';
    let calId = old ? old[24] : '';
    let cal = '';
    if (!data.planDate || !data.planStaff) {
      if (calId) { fairCalDelete_(old[20], calId); calId = ''; cal = 'removed'; }
    } else if (sig !== oldSig || !calId) {
      if (calId) fairCalDelete_(old[20], calId);
      try {
        const r = fairCalCreate_(data);
        calId = r.id; cal = r.msg;
      } catch (e) {
        calId = ''; cal = 'error: ' + e.message;
        console.log('fair cal create: ' + e);
      }
    } else {
      cal = 'kept';
    }

    const vals = [[
      date.replace(/-/g, '/'), no, data.area || '', FAIR_CHK(data.md), data.name || '',
      FAIR_CHK(data.panaJoin), FAIR_CHK(data.panaForm), data.memo || '',
      FAIR_CHK(data.credit), FAIR_CHK(data.cash), fairPlanText_(data), data.garapon || '',
      data.staff || '', data.time || '', data.address || '', data.tel || '',
      data.inMaster ? '○' : '新規', sid, data.code || '', data.card || '',
      data.planDate ? (data.planStaff || '') : '', planDT, data.planDate && data.planTime ? (data.planHours || '1') : '',
      data.planWhat || '', calId, data.noGift ? '対象外' : (data.notGiven ? '未渡し' : ''), data.kaimono || '', data.paid ? '領収済' : '', data.ham ? 'ハンバーグ' : ''
    ]];
    sh.getRange(row, 1, 1, FAIR_HEADERS.length).setValues(vals);
    return fairJson_({ ok: true, no: no, updated: !!hit, cal: cal });
  } finally {
    lock.releaseLock();
  }
}

// ===== 配達で記念品（来店していない人）=====
// 来店とは別のシート。来店お礼はがき・来店集計には入れない。
const GIFT_SHEET_NAME = 'フェア配達記念品';
const GIFT_HEADERS = ['日付', '№', '区域', '名前', '内容', '渡した人', '時刻', '住所', '電話番号', 'マスタ', '送信ID', '顧客コード', 'カード区分', '記念品'];
const GIFT_COL_ID = 11;

function giftSheet_() {
  const ss = fairSS_();
  let sh = ss.getSheetByName(GIFT_SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(GIFT_SHEET_NAME);
    sh.getRange(1, 1, 1, GIFT_HEADERS.length).setValues([GIFT_HEADERS]).setFontWeight('bold').setBackground('#bae6fd');
    sh.setFrozenRows(1);
    sh.getRange('A:A').setNumberFormat('yyyy/mm/dd');
    ['G', 'I'].forEach(function(c) { sh.getRange(c + ':' + c).setNumberFormat('@'); });
    sh.setColumnWidth(4, 120); sh.setColumnWidth(5, 280);
  }
  if (sh.getRange(1, GIFT_HEADERS.length).getValue() !== GIFT_HEADERS[GIFT_HEADERS.length - 1])
    sh.getRange(1, 1, 1, GIFT_HEADERS.length).setValues([GIFT_HEADERS]).setFontWeight('bold').setBackground('#bae6fd');
  return sh;
}

function giftGet_(p) {
  if (p.action === 'fairGiftSheetUrl') {
    const sh = giftSheet_();
    return fairJson_({ url: sh.getParent().getUrl() + '#gid=' + sh.getSheetId() });
  }
  if (p.action !== 'fairGiftList') return null;
  const date = String(p.date || Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd'));
  const sh = giftSheet_();
  const lr = sh.getLastRow();
  if (lr < 2) return fairJson_([]);
  const out = [];
  sh.getRange(2, 1, lr - 1, GIFT_HEADERS.length).getDisplayValues().forEach(function(r) {
    if (fairYmd_(r[0]) !== date) return;
    out.push({ kind: 'gift', date: date, no: r[1], area: r[2], name: r[3], memo: r[4], staff: r[5], time: r[6],
      address: r[7], tel: r[8], inMaster: r[9] === '○', id: r[10], code: r[11], card: r[12], notGiven: r[13] === '未渡し' });
  });
  return fairJson_(out);
}

function giftPost_(data) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = giftSheet_();
    const lr = sh.getLastRow();
    const sid = String(data.id || '');
    const hit = (sid && lr >= 2)
      ? sh.getRange(2, GIFT_COL_ID, lr - 1, 1).createTextFinder(sid).matchEntireCell(true).findNext()
      : null;
    if (data.action === 'fairGiftDelete') {
      if (hit) sh.deleteRow(hit.getRow());
      return fairJson_({ ok: true });
    }
    const date = data.date || Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
    let row, no;
    if (hit) {
      row = hit.getRow();
      no = sh.getRange(row, 2).getValue();
    } else {
      no = 1;
      if (lr >= 2) sh.getRange(2, 1, lr - 1, 2).getValues().forEach(function(r) {
        if (fairYmd_(r[0]) === date) no = Math.max(no, Number(r[1] || 0) + 1);
      });
      row = lr + 1;
    }
    sh.getRange(row, 1, 1, GIFT_HEADERS.length).setValues([[
      date.replace(/-/g, '/'), no, data.area || '', data.name || '', data.memo || '', data.staff || '', data.time || '',
      data.address || '', data.tel || '', data.inMaster ? '○' : '新規', sid, data.code || '', data.card || '', data.notGiven ? '未渡し' : ''
    ]]);
    return fairJson_({ ok: true, no: no, updated: !!hit });
  } finally {
    lock.releaseLock();
  }
}

// ===== 基本情報（招待状部数・記念品の数など）と残数 =====
const INFO_SHEET_NAME = 'フェア基本情報';
const INFO_KEYS = [['name', 'フェア名'], ['start', '開始日'], ['end', '終了日'], ['invites', '招待状部数'], ['gifts', '記念品の数'],
  ['giftName', '記念品（品名）'], ['game1', 'ゲーム1'], ['game2', 'ゲーム2']];

function infoSheet_() {
  const ss = fairSS_();
  let sh = ss.getSheetByName(INFO_SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(INFO_SHEET_NAME);
    sh.getRange(1, 1, 1, 2).setValues([['項目', '値']]).setFontWeight('bold').setBackground('#fde68a');
    sh.getRange(2, 1, INFO_KEYS.length, 1).setValues(INFO_KEYS.map(function(k) { return [k[1]]; }));
    sh.getRange('B:B').setNumberFormat('@');
    sh.setColumnWidth(1, 120); sh.setColumnWidth(2, 200);
  }
  // 項目を増やしたときは見出しを足す
  const lab = sh.getRange(2, 1, INFO_KEYS.length, 1).getValues();
  if (lab.some(function(r, i) { return r[0] !== INFO_KEYS[i][1]; }))
    sh.getRange(2, 1, INFO_KEYS.length, 1).setValues(INFO_KEYS.map(function(k) { return [k[1]]; }));
  return sh;
}
function infoRead_() {
  const v = infoSheet_().getRange(2, 2, INFO_KEYS.length, 1).getDisplayValues();
  const o = {};
  INFO_KEYS.forEach(function(k, i) { o[k[0]] = String(v[i][0] || '').replace(/\//g, '-'); });
  return o;
}

// 終わったフェアは「フェア履歴」に残す（次のフェアに書き換えても、集計で前のフェアを選んで見られる）
const HIST_SHEET_NAME = 'フェア履歴';
function histSheet_() {
  const ss = fairSS_();
  let sh = ss.getSheetByName(HIST_SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(HIST_SHEET_NAME);
    sh.getRange(1, 1, 1, INFO_KEYS.length).setValues([INFO_KEYS.map(function(k) { return k[1]; })]).setFontWeight('bold').setBackground('#fde68a');
    sh.getRange('A:Z').setNumberFormat('@');
  }
  return sh;
}
function histRead_(cur) {
  const sh = histSheet_(), lr = sh.getLastRow();
  let list = lr >= 2 ? sh.getRange(2, 1, lr - 1, INFO_KEYS.length).getDisplayValues().map(function(r) {
    const o = {}; INFO_KEYS.forEach(function(k, i) { o[k[0]] = String(r[i] || '').replace(/\//g, '-'); }); return o;
  }).filter(function(o) { return o.start; }) : [];
  const today = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
  if (cur && cur.start && cur.end && cur.end < today && !list.some(function(o) { return o.start === cur.start; })) {
    sh.appendRow(INFO_KEYS.map(function(k) { return String(cur[k[0]] || ''); }));
    list.push(cur);
  }
  return list;
}

// 期間中（開始日〜終了日、未設定なら全部）の来店数・記念品を渡した数
function fairInfoGet_() {
  const info = infoRead_();
  const inRange = function(d) { return (!info.start || d >= info.start) && (!info.end || d <= info.end); };
  let raiten = 0, given = 0, notGiven = 0, giftRows = 0;
  const people = [];   // 重複チェック用：[種類, 日付, 名前, 顧客コード, 電話, 送信ID]
  const vs = fairSheet_(), vl = vs.getLastRow();
  if (vl >= 2) vs.getRange(2, 1, vl - 1, FAIR_HEADERS.length).getDisplayValues().forEach(function(r) {
    const d = fairYmd_(r[0]);
    if (!inRange(d)) return;
    raiten++;
    if (r[25] === '未渡し') notGiven++; else if (r[25] !== '対象外') given++;
    people.push(['v', d, r[4], r[18], r[15], r[17]]);
  });
  const gs = giftSheet_(), gl = gs.getLastRow();
  if (gl >= 2) gs.getRange(2, 1, gl - 1, GIFT_HEADERS.length).getDisplayValues().forEach(function(r) {
    const d = fairYmd_(r[0]);
    if (!inRange(d)) return;
    giftRows++;
    if (r[13] === '未渡し') notGiven++; else given++;
    people.push(['g', d, r[3], r[11], r[8], r[10]]);
  });
  const total = Number(String(info.gifts).replace(/[^\d]/g, '')) || 0;
  return fairJson_({ ok: true, info: info, raiten: raiten, haitatsu: giftRows, given: given, notGiven: notGiven,
    remain: total ? total - given : null, people: people, history: histRead_(info) });
}

function fairInfoSave_(data) {
  const sh = infoSheet_();
  const d = data.info || {};
  sh.getRange(2, 2, INFO_KEYS.length, 1).setValues(INFO_KEYS.map(function(k) { return [String(d[k[0]] || '')]; }));
  return fairInfoGet_();
}

// ===== フェアの売上（商品見積アプリの台帳から読む）=====
// 商品見積でフェア期間に作った見積を読み、「フェア売上」シートに書き出して返す。
// 金額・成約の判定・品目の数え方は商品見積側（fairUriage_）が決める。
const SHOHIN_URL = 'https://script.google.com/macros/s/AKfycbwvdA3LTxWHAEk2PLPKcOdWjS8hJMSLJYApa3O2EU9vvBsgdsRn8SA3Q-EZSgGccvM/exec';
const URIAGE_SHEET_NAME = 'フェア売上';

function fairUriage_() { return fairJson_(fairUriageData_()); }
function fairUriageData_() {
  const info = infoRead_();
  const t = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
  const start = info.start || t, end = info.end || info.start || t;
  const res = UrlFetchApp.fetch(SHOHIN_URL + '?action=fairUriage&pin=4926&start=' + start + '&end=' + end, { muteHttpExceptions: true });
  const j = JSON.parse(res.getContentText());
  if (!j.ok) return { ok: false };
  // 来店した人か（名前の空白を除いて比べる）
  const nk = function(s) { return String(s || '').replace(/[\s　]/g, ''); };
  const visited = {};
  const vs = fairSheet_(), vl = vs.getLastRow();
  if (vl >= 2) vs.getRange(2, 1, vl - 1, 5).getDisplayValues().forEach(function(r) {
    const d = fairYmd_(r[0]); if (d >= start && d <= end) visited[nk(r[4])] = true;
  });
  const list = j.list.map(function(x) {
    return { eNo: x.eNo, made: x.made, cust: x.cust, tantou: x.tantou, total: x.total, plan: x.plan,
      seiyaku: x.seiyaku, kinds: x.kinds, others: x.others, goods: x.goods || [], raiten: !!visited[nk(x.cust)] };
  });
  // シートに書き出す（毎回まるごと書き直す）
  const ss = fairSS_();
  const sh = ss.getSheetByName(URIAGE_SHEET_NAME) || ss.insertSheet(URIAGE_SHEET_NAME);
  const head = ['見積No', '作った日', 'お客様', '来店', '担当', '金額', '成約'].concat(j.kinds).concat(['その他の中身']);
  const rows = list.map(function(x) {
    return [x.eNo, x.made.replace(/-/g, '/'), x.cust, x.raiten ? '○' : '', x.tantou, x.total, x.seiyaku ? '成約' : '見積']
      .concat(j.kinds.map(function(k) { return x.kinds[k] || ''; })).concat([(x.others || []).join('、')]);
  });
  sh.clearContents();
  sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#fde68a');
  if (rows.length) {
    sh.getRange(2, 1, rows.length, head.length).setValues(rows);
    sh.getRange(2, 6, rows.length, 1).setNumberFormat('#,##0');
  }
  sh.getRange(rows.length + 3, 1).setValue('更新 ' + Utilities.formatDate(new Date(), 'Asia/Tokyo', 'M/d HH:mm') + '（フェア来店記録アプリの集計を開いたとき）');
  return { ok: true, kinds: j.kinds, list: list, start: start, end: end, url: ss.getUrl() + '#gid=' + sh.getSheetId() };
}

// ★一度だけエディタで実行する：フェア売上を読むための許可（外のアプリを読む権限）
function フェア売上の許可() {
  UrlFetchApp.fetch(SHOHIN_URL + '?action=fairUriage&pin=4926');
  return 'OK';
}

// ===== フェア日報（1日1行。開くたびに数字を書き直す。ひとことは残す）=====
const NIPPO_SHEET_NAME = 'フェア日報';
const NIPPO_HEADERS = ['日付', '来店', '来店累計', '来店率', '配達で記念品', '記念品を渡した', '記念品の残り', 'まだ渡してない',
  'パナカード会員', 'ﾊﾟﾅｶｰﾄﾞ入会', 'ﾊﾟﾅｶｰﾄﾞ用紙記入', 'MD', 'クレジット', '現金', '予定を入れた', '新規のお客様',
  '成約', '成約金額', '見積中', '見積中金額', '成約の品目', '区域別', 'ガラポン', 'ゲーム1', 'ゲーム2', '記念品', 'ひとこと'];

function nippoSheet_() {
  const ss = fairSS_();
  let sh = ss.getSheetByName(NIPPO_SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(NIPPO_SHEET_NAME, 0);
    sh.getRange(1, 1, 1, NIPPO_HEADERS.length).setValues([NIPPO_HEADERS]).setFontWeight('bold').setBackground('#fed7aa');
    sh.setFrozenRows(1); sh.setFrozenColumns(1);
    sh.getRange('A:A').setNumberFormat('@');
    sh.setColumnWidth(NIPPO_HEADERS.length, 360);
  }
  return sh;
}
function nippoComments_() {
  const sh = nippoSheet_(), o = {};
  const all = sh.getDataRange().getDisplayValues();
  const ci = all[0].indexOf('ひとこと');
  all.slice(1).forEach(function(r) { if (ci >= 0) o[String(r[0]).replace(/\//g, '-')] = r[ci]; });
  // 見出しが変わったら（項目を減らした等）シートを今の見出しで作り直す。ひとことは上で読んだので消えない
  if (all[0].join('\t') !== NIPPO_HEADERS.join('\t')) {
    sh.getDataRange().clearContent();
    sh.getRange(1, 1, 1, NIPPO_HEADERS.length).setValues([NIPPO_HEADERS]).setFontWeight('bold').setBackground('#fed7aa');
    if (sh.getMaxColumns() > NIPPO_HEADERS.length) sh.getRange(1, NIPPO_HEADERS.length + 1, 1, sh.getMaxColumns() - NIPPO_HEADERS.length).setBackground(null);
    sh.setColumnWidth(NIPPO_HEADERS.length, 360);
  }
  return o;
}

function fairNippo_() {
  const info = infoRead_();
  const t = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
  const start = info.start || t, end = info.end || start;
  const dates = [];
  for (let d = new Date(start + 'T00:00:00+09:00'); dates.length < 31; d.setDate(d.getDate() + 1)) {
    const k = Utilities.formatDate(d, 'Asia/Tokyo', 'yyyy-MM-dd'); if (k > end) break; dates.push(k);
  }
  const num = function(x) { return Number(String(x || '').replace(/[^\d]/g, '')) || 0; };
  const inv = num(info.invites), tot = num(info.gifts);
  const V = {}, G = {};
  dates.forEach(function(d) { V[d] = []; G[d] = []; });
  const vs = fairSheet_(), vl = vs.getLastRow();
  if (vl >= 2) vs.getRange(2, 1, vl - 1, FAIR_HEADERS.length).getDisplayValues().forEach(function(r) { const d = fairYmd_(r[0]); if (V[d]) V[d].push(r); });
  const gs = giftSheet_(), gl = gs.getLastRow();
  if (gl >= 2) gs.getRange(2, 1, gl - 1, GIFT_HEADERS.length).getDisplayValues().forEach(function(r) { const d = fairYmd_(r[0]); if (G[d]) G[d].push(r); });
  let ur = null;
  try { ur = fairUriageData_(); if (!ur.ok) ur = null; } catch (e) { ur = null; }
  const com = nippoComments_();
  const cnt = function(a, f) { return a.filter(f).length; };
  const tally = function(a, f) { const o = {}; a.forEach(function(r) { const k = f(r); if (k) o[k] = (o[k] || 0) + 1; }); return o; };
  const txt = function(o) { return Object.keys(o).map(function(k) { return k + ' ' + o[k]; }).join('・'); };
  let acc = 0, givenAcc = 0;
  const days = dates.map(function(d) {
    const v = V[d], g = G[d];
    acc += v.length;
    const given = cnt(v, function(r) { return r[25] !== '未渡し' && r[25] !== '対象外'; }) + cnt(g, function(r) { return r[13] !== '未渡し'; });
    givenAcc += given;
    const u = ur ? ur.list.filter(function(x) { return x.made === d; }) : null;
    const sei = u ? u.filter(function(x) { return x.seiyaku; }) : [], est = u ? u.filter(function(x) { return !x.seiyaku; }) : [];
    const sum = function(a) { return a.reduce(function(s2, x) { return s2 + (Number(x.total) || 0); }, 0); };
    const kinds = {};
    sei.forEach(function(x) { Object.keys(x.kinds).forEach(function(k) { kinds[k] = (kinds[k] || 0) + x.kinds[k]; }); });
    const areas = {};
    ['1区','2区','3区','4区','5区','6区','7区','8区','9区'].forEach(function(a) { const n = cnt(v, function(r) { return r[2] === a; }); if (n) areas[a] = n; });
    return {
      date: d, raiten: v.length, acc: acc, rate: inv ? Math.round(acc / inv * 1000) / 10 : null,
      haitatsu: g.length, given: given, remain: tot ? tot - givenAcc : null,
      notGiven: cnt(v, function(r) { return r[25] === '未渡し'; }) + cnt(g, function(r) { return r[13] === '未渡し'; }),
      pana: cnt(v, function(r) { return /ﾊﾟﾅ|パナ/.test(r[19]) && !/終了/.test(r[19]); }),
      panaJoin: cnt(v, function(r) { return !!r[5]; }), panaForm: cnt(v, function(r) { return !!r[6]; }),
      md: cnt(v, function(r) { return !!r[3]; }), credit: cnt(v, function(r) { return !!r[8]; }), cash: cnt(v, function(r) { return !!r[9]; }),
      plan: cnt(v, function(r) { return !!r[21]; }), shinki: cnt(v, function(r) { return r[16] !== '○'; }),
      sei: u ? sei.length : null, seiYen: u ? sum(sei) : null, est: u ? est.length : null, estYen: u ? sum(est) : null,
      kinds: txt(kinds), areas: txt(areas), gara: txt(tally(v, function(r) { return r[11]; })),
      comment: com[d] || ''
    };
  });
  const sh = nippoSheet_();
  const rows = days.map(function(x) {
    const nz = function(n) { return n === null ? '' : n; };
    return [x.date.replace(/-/g, '/'), x.raiten, x.acc, x.rate === null ? '' : x.rate + '%', x.haitatsu, x.given, nz(x.remain), x.notGiven,
      x.pana, x.panaJoin, x.panaForm, x.md, x.credit, x.cash, x.plan, x.shinki,
      nz(x.sei), nz(x.seiYen), nz(x.est), nz(x.estYen), x.kinds, x.areas, x.gara,
      info.game1 || '', info.game2 || '', info.giftName || '', x.comment];
  });
  const lr = sh.getLastRow();
  if (lr >= 2) sh.getRange(2, 1, lr - 1, NIPPO_HEADERS.length).clearContent();
  if (rows.length) {
    sh.getRange(2, 1, rows.length, NIPPO_HEADERS.length).setValues(rows);
    sh.getRange(2, 18, rows.length, 1).setNumberFormat('#,##0'); sh.getRange(2, 20, rows.length, 1).setNumberFormat('#,##0');
  }
  return { ok: true, info: info, days: days, uriageOk: !!ur, url: sh.getParent().getUrl() + '#gid=' + sh.getSheetId() };
}

function fairNippoSave_(data) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = nippoSheet_(), lr = sh.getLastRow();
    const key = String(data.date || '').replace(/-/g, '/');
    let row = 0;
    if (lr >= 2) sh.getRange(2, 1, lr - 1, 1).getDisplayValues().forEach(function(r, i) { if (r[0] === key) row = i + 2; });
    if (!row) { row = lr + 1; sh.getRange(row, 1).setValue(key); }
    sh.getRange(row, NIPPO_HEADERS.length).setValue(String(data.comment || ''));
    return { ok: true };
  } finally { lock.releaseLock(); }
}
