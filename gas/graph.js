// ===== 日報まとめPDFの「グラフ」ページ（2026-12-05〜） =====
// 上：見積（作った日）高山＝青・伊藤＝エンジの棒（日ごと）＋それぞれの累計の線
// 下：成約＝赤・工事＝緑の棒（日ごと）＋それぞれの累計の線
// 数え方は経営ポータルの実績（tools/build-jisseki.js）と同じ。
//   見積＝商品見積の台帳（読むだけ）・作った人＝J列・作った日＝初回作成日
//   成約＝成約日→工事済→工事日（即売は見積の日）
//   工事＝日報の一人あたり（写真なしの工事は半額・高山は全額）。高山の日報が月10件未満なら、
//         カレンダーで行った見積（添付の見積書かお客様名で照合）の金額を行った人数で割る
// 台帳は店のアカウントで直接読む（リンク共有に頼らない。共有を閉じても動く）2026-12-24
function graphLedgerRows_() {
  var sh = SpreadsheetApp.openById(CUSTOMER_MASTER_SS_ID).getSheetByName('入力');
  return sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getDisplayValues();
}
// 実績（jisseki.html）の自動更新に渡すデータ。合言葉（GitHub Secrets の JISSEKI_PIN）が要る。
// 使う列だけ残し、電話・住所などは空にして渡す
var JISDATA_KEY_HASH = '5aff851e6f8891264057d95a36e046cef137e370a58b4eeda3bd45cdc1333eb8';
function jisData_(p) {
  var h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(p.pin || ''), Utilities.Charset.UTF_8)
    .map(function(x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('');
  if (h !== JISDATA_KEY_HASH) return { error: 'pin' };
  var rows, keep;
  if (p.what === 'ledger') {
    rows = graphLedgerRows_(); keep = [0, 1, 2, 3, 4, 5, 8, 9, 11, 21, 22, 23, 26];
  } else if (p.what === 'gyomu') {
    var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName('日報') || ss.getSheets()[0];
    rows = sh.getRange(1, 1, sh.getLastRow(), Math.min(22, sh.getLastColumn())).getDisplayValues(); keep = [0, 1, 2, 4, 12, 20];
    // 担当の列が1つ右にずれた古い行をそろえる
    rows = rows.map(function(r) { return (!r[1] && r[2]) ? [r[0]].concat(r.slice(2)) : r; });
  } else return { error: 'what' };
  return rows.map(function(r) { return r.map(function(v, i) { return keep.indexOf(i) >= 0 ? v : ''; }); });
}
var GRAPH_SKIP = ['在庫確認', '当日急ぎ', '片付け', '日報', '伝票', '準備', '予定あり', '予定有り', 'TEL】', '☎', '電話連絡', '連絡】', '見積り', '見積書', '発注', '入荷', '納期', '休', '会議', '打合せ', 'ミーティング', '朝礼', 'フェア準備', '口座', '買物'];

var GRAPH_CSV_MEMO_ = null; // 1回の実行の中で台帳を何度も取りに行かない
var GRAPH_E_MEMO_ = null;   // 最後に読んだ見積（エアコンの台数用）

function graphYmd_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, 'Asia/Tokyo', 'yyyy-MM-dd');
  var m = String(v || '').match(/(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/);
  return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : '';
}
function graphYen_(v) { return Number(String(v || '').replace(/[^\d.-]/g, '')) || 0; }
function graphSen_(v) { var n = graphYen_(v); return n > 10000 ? n / 1000 : n; }
function graphWho_(t) { t = String(t || ''); return /伊藤/.test(t) ? '伊藤' : /服部/.test(t) ? '服部' : /高山/.test(t) ? '高山' : ''; }
function graphNameKey_(s) {
  return String(s || '').replace(/[☎✨★☆●○◆■▲✓]/g, '').replace(/^[^】]{0,4}】/, '').replace(/[①-⑨]/g, '')
    .replace(/[（(].*?[）)]/g, '').replace(/様.*$/, '').replace(/^(サ|工|配|修|現|見|高|仮)】/, '').replace(/[\s　]/g, '');
}

// ymd の月の1日〜ymd までの日ごとの数字（千円）
function dailyGraphData_(ymd, nippoVals) {
  var ym = ymd.slice(0, 7), last = Number(ymd.slice(8, 10));
  var days = [];
  for (var i = 1; i <= last; i++) days.push({ d: ym + '-' + ('0' + i).slice(-2), tak: 0, ito: 0, sei: 0, koji: 0 });
  var byD = {}; days.forEach(function(x) { byD[x.d] = x; });

  // 見積台帳
  var csv = GRAPH_CSV_MEMO_ || (GRAPH_CSV_MEMO_ = graphLedgerRows_());
  var rows = csv.slice(1);
  var E = [], est = {};
  rows.forEach(function(r) {
    var no = String(r[0] || '').trim();
    if (!no || r[8] === 'invoice') return;
    var date = graphYmd_(r[1]), sokubai = r[8] === 'sokubai';
    var x = { no: no, cust: graphNameKey_(r[2]), total: graphYen_(r[4]), tan: graphWho_(r[9]),
      made: graphYmd_(r[22]) || date, koji: graphYmd_(r[11]), sumi: graphYmd_(r[21]),
      seiyaku: graphYmd_(r[23]) || graphYmd_(r[11]) || graphYmd_(r[21]) || (sokubai ? date : ''), sokubai: sokubai, kenmei: String(r[3] || '').trim() };
    x.items = r[5]; x.name = String(r[2] || '').trim(); x.seiDate = graphYmd_(r[23]);
    if (/^キャンセル/.test(String(r[26] || '').trim())) { x.cancel = true; x.seiyaku = ''; x.seiDate = ''; x.koji = ''; x.sumi = ''; } est[no] = x; E.push(x);
  });
  // 作り直し：同じ人・同じ月・同じお客様・同じ件名の見積は1件だけ数える（成約したもの→無ければ最後のもの）。実績と同じ
  var grp = {};
  E.forEach(function(x) { if (x.sokubai || !x.cust) return; var k = [x.tan, x.made.slice(0, 7), x.cust, x.kenmei].join('|'); (grp[k] = grp[k] || []).push(x); });
  Object.keys(grp).forEach(function(k) {
    var a = grp[k]; if (a.length < 2) return;
    var desc = function(p, q) { return p.no < q.no ? 1 : -1; };
    var keep = a.filter(function(x) { return x.seiyaku; }).sort(desc)[0] || a.slice().sort(desc)[0];
    a.forEach(function(x) { if (x !== keep) x.old = true; });
  });
  E.forEach(function(x) {
    var m = byD[x.made];
    if (m && !x.sokubai && !x.old) { if (x.tan === '高山') m.tak += x.total / 1000; else if (x.tan === '伊藤') m.ito += x.total / 1000; }
    var s = byD[x.seiyaku];
    if (s && !x.old) s.sei += x.total / 1000;
  });

  // 日報（工事）
  var nip = nippoVals.filter(function(r) { return nippoYmd_(r[0]).slice(0, 7) === ym; });
  var takNippo = nip.filter(function(r) { return String(r[1]).trim() === '高山'; }).length >= 10;
  nip.forEach(function(r) {
    var x = byD[nippoYmd_(r[0])]; if (!x) return;
    var st = String(r[1]).trim();
    if (!/高山|伊藤|服部/.test(st)) return;
    if (st === '高山' && !takNippo) return;
    if (/集金|見積/.test(String(r[4]))) return;
    var half = st !== '高山' && /工事/.test(String(r[4])) && !String(r[20] || '').trim();
    x.koji += graphSen_(r[12]) * (half ? 0.5 : 1);
  });

  // 高山の日報が少ない月：カレンダーで行った分
  if (!takNippo) {
    var cal = [];
    try {
      cal = graphCal_(ym + '-01', ymd, ['高山', '伊藤', '服部']);
    } catch (e) { cal = []; }
    var went = {};
    var addWent = function(no, d, st) { var k = no + '|' + d; (went[k] = went[k] || {})[st] = 1; };
    var byDay = {};
    E.forEach(function(x) { [x.koji, x.sumi].forEach(function(d) { if (d) (byDay[d] = byDay[d] || []).push(x); }); });
    cal.forEach(function(e) {
      (e.files || []).forEach(function(f) { var m = String(f.title).match(/^(\d{6}-\d{6})/); if (m) addWent(m[1], e.date, e.staff); });
      if (GRAPH_SKIP.some(function(w) { return String(e.title).indexOf(w) >= 0; })) return;
      var k = graphNameKey_(e.title); if (k.length < 2) return;
      (byDay[e.date] || []).forEach(function(x) {
        if (x.cust.length >= 2 && (k.indexOf(x.cust) >= 0 || x.cust.indexOf(k) >= 0)) addWent(x.no, e.date, e.staff);
      });
    });
    Object.keys(went).forEach(function(k) {
      var p = k.split('|'), x = est[p[0]], set = went[k], day = byD[p[1]];
      if (x && day && set['高山'] && (x.koji === p[1] || x.sumi === p[1])) day.koji += x.total / Object.keys(set).length / 1000;
    });
    E.forEach(function(x) { if (x.sokubai && x.tan === '高山' && byD[x.seiyaku]) byD[x.seiyaku].koji += x.total / 1000; });
  }
  GRAPH_E_MEMO_ = E;
  return days;
}

// temp（まとめPDFの一時スプレッドシート）の先頭に「グラフ」ページを足す
function addDailyGraphSheet_(temp, ymd, nippoVals) {
  var days = dailyGraphData_(ymd, nippoVals);
  var d0 = new Date(ymd + 'T00:00:00+09:00');
  var mm = d0.getMonth() + 1;

  // 元データ（隠す。PDFには出ない）
  var data = temp.insertSheet('グラフデータ');
  var tbl = [['日', '高山', '伊藤', '高山 累計', '伊藤 累計', '', '日', '成約', '工事', '成約 累計', '工事 累計']];
  var c = { tak: 0, ito: 0, sei: 0, koji: 0 };
  for (var i = 0; i < 31; i++) {
    var x = days[i], lab = String(i + 1);
    if (x) {
      c.tak += x.tak; c.ito += x.ito; c.sei += x.sei; c.koji += x.koji;
      tbl.push([lab, Math.round(x.tak), Math.round(x.ito), Math.round(c.tak), Math.round(c.ito), '',
                lab, Math.round(x.sei), Math.round(x.koji), Math.round(c.sei), Math.round(c.koji)]);
    } else {
      tbl.push([lab, null, null, null, null, '', lab, null, null, null, null]);
    }
  }
  data.getRange(1, 1, tbl.length, 11).setValues(tbl);
  data.getRange(2, 1, 31, 1).setNumberFormat('@');
  data.getRange(2, 7, 31, 1).setNumberFormat('@');

  var g = temp.insertSheet('グラフ');
  temp.setActiveSheet(g); temp.moveActiveSheet(1);
  g.setColumnWidths(1, 12, 80);
  var fmt = function(n) { return Math.round(n).toLocaleString() + '千円'; };
  g.getRange(1, 1, 1, 12).merge()
    .setValue(mm + '月 日ごとの見積・成約・工事（' + mm + '/1〜' + Number(ymd.slice(8)) + '）　棒＝日ごと（左の目盛り）　線＝累計（右の目盛り）')
    .setFontSize(12).setFontWeight('bold').setBackground('#1a3a5c').setFontColor('#ffffff');

  function combo(col, title, names, colors, row, cumMax, cumNow) {
    // 累計（右）の目盛りは固定。超えたら2,000千円きざみで広げる
    var top = cumMax; while (cumNow > top) top += 2000;
    var ch = g.newChart().asComboChart()
      .addRange(data.getRange(1, col, 32, 5))
      .setNumHeaders(1)
      .setTitle(title)
      .setOption('series', {
        0: { type: 'bars', color: colors[0], targetAxisIndex: 0 },
        1: { type: 'bars', color: colors[1], targetAxisIndex: 0 },
        2: { type: 'line', color: colors[0], targetAxisIndex: 1, pointSize: 4, lineWidth: 2 },
        3: { type: 'line', color: colors[1], targetAxisIndex: 1, pointSize: 4, lineWidth: 2 }
      })
      .setOption('vAxes', { 0: { title: '日ごと（千円）', viewWindow: { min: 0 } }, 1: { title: '累計（千円）', viewWindow: { min: 0, max: top }, ticks: [0, top / 4, top / 2, top * 3 / 4, top] } })
      .setOption('legend', { position: 'top' })
      .setOption('hAxis', { showTextEvery: 1, textStyle: { fontSize: 9 } })
      .setOption('width', 980).setOption('height', 300)
      .setPosition(row, 1, 0, 0)
      .build();
    g.insertChart(ch);
  }
  var t = days.reduce(function(a, x) { a.tak += x.tak; a.ito += x.ito; a.sei += x.sei; a.koji += x.koji; return a; }, { tak: 0, ito: 0, sei: 0, koji: 0 });
  combo(1, '見積（作った日）　高山 ' + fmt(t.tak) + '　伊藤 ' + fmt(t.ito), ['高山', '伊藤'], ['#1f5fbf', '#8e1f3a'], 2, 12000, Math.max(t.tak, t.ito));
  combo(7, '成約・工事　成約 ' + fmt(t.sei) + '　工事 ' + fmt(t.koji), ['成約', '工事'], ['#d62828', '#2a9d4b'], 17, 8000, Math.max(t.sei, t.koji));
  // チャートの下まで印刷範囲に入るよう、行を確保
  g.getRange(32, 1).setValue(' ');
  data.hideSheet();
}

// 試し：グラフページだけのPDFを作ってURLを返す（?action=graphtest&date=YYYY-MM-DD）
function graphTestPdf_(ymd) { return graphOnlyPdf_(ymd, 'グラフ試し_').getId(); }

// グラフだけのPDF（その日の日報が0件で、まとめPDFが作られない日用）
function graphOnlyPdf_(ymd, prefix) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('日報') || ss.getSheets()[0];
  var vals = sheet.getRange(2, 1, sheet.getLastRow() - 1, 21).getValues();
  var temp = SpreadsheetApp.create('Temp_グラフ試し_' + ymd);
  addDailyGraphSheet_(temp, ymd, vals);
  var first = temp.getSheets().filter(function(s) { return s.getName() === 'シート1' || s.getName() === 'Sheet1'; })[0];
  if (first) temp.deleteSheet(first);
  SpreadsheetApp.flush();
  var url = 'https://docs.google.com/spreadsheets/d/' + temp.getId() +
    '/export?format=pdf&size=A4&portrait=false&fitw=true&gridlines=false&top_margin=0.3&bottom_margin=0.3&left_margin=0.3&right_margin=0.3';
  var res = UrlFetchApp.fetch(url, { headers: { 'Authorization': 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  DriveApp.getFileById(temp.getId()).setTrashed(true);
  var folder = getWritableFolder_('NIPPO_SUMMARY_FOLDER_ID', null, '日報まとめ(PDF)');
  if (res.getResponseCode() !== 200) throw new Error('グラフPDF失敗: ' + res.getResponseCode());
  var file = folder.createFile(res.getBlob().setName((prefix || 'グラフ_') + ymd + '.pdf'));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return file;
}

// まとめ本文に付けるグラフPDFのリンク（日報0件の日用）。失敗したら空文字
function graphLink_(ymd) {
  try { return '\n\n📈 グラフ（見積・成約・工事）※横向きで\n' + graphOnlyPdf_(ymd, 'グラフ_').getUrl(); }
  catch (gErr) {
    try { SpreadsheetApp.getActiveSpreadsheet().getSheets()[0].appendRow(['グラフ作成エラー', new Date(), ymd, String(gErr)]); } catch (e) {}
    return '';
  }
}

// ===== 数字アプリ（suji.html）用：集計だけ返す（お客様名は返さない） =====
// ?action=dash&pin=経営PIN&ym=YYYY-MM（今月は10分・過ぎた月は6時間とっておく）
// PIN はこのファイル（公開リポジトリ）に書かない。ハッシュで照合する
var DASH_PIN_HASH = '85226033824be1fe73a57b9a6465f62ad2a6ba43f651b10fb83a24bc9bea32ff';
function dashPinOk_(p) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(p || ''), Utilities.Charset.UTF_8);
  return b.map(function(x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('') === DASH_PIN_HASH;
}
function dashNippoVals_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('日報') || ss.getSheets()[0];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, 21).getValues();
}
function dashUpto_(ym) {
  var today = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
  if (ym === today.slice(0, 7)) return today;
  var p = ym.split('-'), last = new Date(Number(p[0]), Number(p[1]), 0).getDate();
  return ym + '-' + ('0' + last).slice(-2);
}
function dashMonth_(ym) {
  var cache = CacheService.getScriptCache(), key = 'dash18_' + ym;
  var hit = cache.get(key); if (hit) return hit;
  var upto = dashUpto_(ym);
  var nv = dashNippoVals_();
  var days = dailyGraphData_(upto, nv).map(function(x) {
    return [Number(x.d.slice(8)), Math.round(x.tak), Math.round(x.ito), Math.round(x.sei), Math.round(x.koji)];
  });
  var extra = {};
  try { extra = dashExtra_(ym, nv); } catch (e) { extra = { err: String(e) }; }
  var mk = {};
  try { mk = 目標の達成状況(ym); } catch (e) { mk = {}; }
  var out = JSON.stringify({ ym: ym, upto: upto, days: days, staff: (mk.staff || []).map(function(s) {
    return { name: s.name, value: s.value, kouji: s.kouji, mikomi: s.mikomi, unit: s.unit, levels: s.levels, pct: s.pct, rank: s.rank, mark: s.mark, color: s.color, count: s.count };
  }), extra: extra, at: Utilities.formatDate(new Date(), 'Asia/Tokyo', 'M/d HH:mm') });
  try { cache.put(key, out, upto.slice(0, 7) === Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM') ? 600 : 21600); } catch (e) {}
  return out;
}

// ===== 数字アプリ：ほかのデータ（業務日報の件数・ひまわり・受注日報・フェア来店）。名前・電話は返さない =====
var DASH_HIMAWARI_SS = '1WMsviRURr3Lwfi4zy4-dvH7DHO3uq4WXb4NBScwLqi4';
var DASH_JUCHU_SS = '1Cg5FACS_HqpAlchsU6O4ansNHc7GO_FOWAYhpX_72_w';
var DASH_FAIR_SS = '1POoG7cVDZ4GR6Nu-gtn1vcEjlTrRpQmR4eEaKfTaQ1o';
function dashInc_(o, k, n) { k = String(k || '').trim() || '（空）'; o[k] = (o[k] || 0) + (n == null ? 1 : n); }
function dashExtra_(ym, nippoVals) {
  var out = {};
  // 業務日報：人ごと・種別ごとの件数と金額
  try {
    var g = {};
    nippoVals.forEach(function(r) {
      if (nippoYmd_(r[0]).slice(0, 7) !== ym) return;
      var st = String(r[1]).trim(); if (!st) return;
      var p = g[st] = g[st] || { n: 0, kind: {}, sen: 0, noPhoto: 0, days: {} };
      p.n++; dashInc_(p.kind, String(r[4]).split(/[、,・]/)[0]); p.sen += graphSen_(r[12]); p.days[nippoYmd_(r[0])] = 1;
      if (/工事/.test(String(r[4])) && !String(r[20] || '').trim()) p.noPhoto++;
    });
    Object.keys(g).forEach(function(k) { g[k].sen = Math.round(g[k].sen); g[k].days = Object.keys(g[k].days).length; });
    out.gyomu = g;
  } catch (e) { out.gyomuErr = String(e); }
  // ひまわり日報（全データ：日にち・担当・区域・面談・TEL・ポスティング）
  try {
    var hv = SpreadsheetApp.openById(DASH_HIMAWARI_SS).getSheetByName('全データ').getDataRange().getValues().slice(1);
    var h = {}, hd = {};
    hv.forEach(function(r) {
      var d = graphYmd_(r[0]); if (d.slice(0, 7) !== ym) return;
      var st = String(r[1]).trim(); if (!st) return;
      var p = h[st] = h[st] || { days: {}, visits: 0, tels: 0, posts: 0 };
      p.days[d] = 1; p.visits += Number(r[3]) || 0; p.tels += Number(r[4]) || 0; p.posts += Number(r[5]) || 0;
      dashInc_(hd, Number(d.slice(8)), Number(r[3]) || 0);
    });
    Object.keys(h).forEach(function(k) { h[k].days = Object.keys(h[k].days).length; });
    out.himawari = { staff: h, byDay: hd };
  } catch (e) { out.himawariErr = String(e); }
  // 受注日報（日付・登録時刻・担当・種類・…・サービス種別(8)・商品区分(10)）
  try {
    var jss = SpreadsheetApp.openById(DASH_JUCHU_SS);
    var jsh = jss.getSheetByName('受注日報シート') || jss.getSheetByName('受注表') || jss.getSheetByName('受注日報') || jss.getSheets()[0];
    var jv = jsh.getDataRange().getValues().slice(1), j = { n: 0, tanto: {}, shurui: {}, service: {}, shohin: {} };
    jv.forEach(function(r) {
      if (graphYmd_(r[0]).slice(0, 7) !== ym) return;
      j.n++; dashInc_(j.tanto, r[2]); dashInc_(j.shurui, r[3]);
      if (String(r[7]).trim()) dashInc_(j.service, r[7]);
      if (String(r[9]).trim()) dashInc_(j.shohin, r[9]);
    });
    out.juchu = j;
  } catch (e) { out.juchuErr = String(e); }
  // 人ごとの実績＝工事・配達（カレンダーの担当者・2人なら半分）＋販売（成約した見積の担当者に全額）
  try { out.work = dashWork_(ym); } catch (e) { out.workErr = String(e); }
  // エアコン（見積台数＝その月に作った見積・作り直しは1件／成約台数＝その月に成約。成約は8月から）
  try { out.air = dashAir_(ym); } catch (e) { out.airErr = String(e); }
  // 売上＝その月に工事・配達した見積の合計（工事日→工事済。その場販売は販売日。工事済は「工事おわり」をまとめて押した日なので後回し）。今日より先の工事日は入れない
  try {
    var upto = dashUpto_(ym), u = 0, un = 0, ul = [], tl = [];
    (GRAPH_E_MEMO_ || []).forEach(function(x) { if (!x.old && !x.sokubai && x.tan === '高山' && x.made.slice(0, 7) === ym && x.made <= upto) tl.push([x.made, x.name, x.kenmei, x.total]); });
    (GRAPH_E_MEMO_ || []).forEach(function(x) {
      if (x.old) return;
      var d = x.koji || x.sumi || (x.sokubai ? x.seiyaku : '');
      if (d && d.slice(0, 7) === ym && d <= upto) { u += x.total; un++; ul.push([d, x.name, x.kenmei, x.total]); }
    });
    out.uriage = { sen: Math.round(u / 1000), n: un, list: ul, takList: tl };
    // 服部の工事（日報の1人あたり金額。目標と同じ数え方）
    var hl = [];
    nippoVals.forEach(function(r) { if (nippoYmd_(r[0]).slice(0, 7) !== ym || String(r[1]).trim() !== '服部') return; var a = (Number(r[12]) || Number(r[11]) || 0) * 1000; if (a) hl.push([nippoYmd_(r[0]), String(r[3] || '').trim(), String(r[4] || '').trim(), a]); });
    out.uriage.hatList = hl;
    // これからの予定＝成約していて、まだ工事・配達していない見積（工事日が明日以降／工事日が未定で成約日あり）
    var today = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd'), ym0 = today.slice(0, 7);
    var y = { month: 0, monthN: 0, later: 0, laterN: 0, undated: 0, undatedN: 0, monthL: [], laterL: [], undatedL: [] };
    (GRAPH_E_MEMO_ || []).forEach(function(x) {
      if (x.old || x.sokubai || x.sumi) return;
      if (x.koji && x.koji > today) { var row = [x.koji, x.name, x.kenmei, x.total]; if (x.koji.slice(0, 7) === ym0) { y.month += x.total; y.monthN++; y.monthL.push(row); } else { y.later += x.total; y.laterN++; y.laterL.push(row); } }
      else if (!x.koji && x.seiDate) { y.undated += x.total; y.undatedN++; y.undatedL.push([x.seiDate, x.name, x.kenmei, x.total]); }
    });
    ['month', 'later', 'undated'].forEach(function(k) { y[k] = Math.round(y[k] / 1000); });
    out.yotei = y;
  } catch (e) { out.uriageErr = String(e); }
  // フェア来店記録（来店日・区域・内容・クレジット・現金・パナカード入会・予定担当）
  try {
    var fv = SpreadsheetApp.openById(DASH_FAIR_SS).getSheetByName('フェア来店記録').getDataRange().getValues().slice(1);
    var f = { n: 0, ku: {}, byDay: {}, yen: 0, card: 0 };
    fv.forEach(function(r) {
      var d = graphYmd_(r[0]); if (d.slice(0, 7) !== ym) return;
      f.n++; dashInc_(f.ku, String(r[2]).replace(/[^\d①-⑨]/g, '') || '他'); dashInc_(f.byDay, Number(d.slice(8)));
      f.yen += graphYen_(r[8]) + graphYen_(r[9]);
      if (String(r[5]).trim() && !/^(無|なし|×|-)$/.test(String(r[5]).trim())) f.card++;
    });
    out.fair = f;
  } catch (e) { out.fairErr = String(e); }
  return out;
}

// エアコン本体＝明細の品名かメモに型番（CS-○○数字）があり、取付・取外・工事・リサイクル等ではない行
var AIR_EXCL_ = /取付|取外|工事|移設|洗浄|クリーニング|リサイクル|カバー|配管|置台|架台|処分|キャンペーン/;
var AIR_SERIES_ = ['LV', 'XS', 'EX', 'GX', 'J', 'F'];
function airUnits_(x) {
  var it = []; try { it = JSON.parse(x.items || '[]'); } catch (e) { it = []; }
  var out = [];
  it.forEach(function(i) {
    var s = String(i.name || '') + ' ' + String(i.note || ''), m = s.match(/CS-([A-Z]*)\d/);
    if (!m || i.isSubtotal || AIR_EXCL_.test(String(i.name || ''))) return;
    out.push({ series: AIR_SERIES_.indexOf(m[1]) >= 0 ? m[1] : 'その他', qty: Number(i.qty) || 1 });
  });
  return out;
}
function dashAir_(ym) {
  var E = GRAPH_E_MEMO_ || [], made = {}, won = {}, done = {}, mt = 0, wt = 0, dt = 0, ok = ym >= '2026-08', upto = dashUpto_(ym);
  E.forEach(function(x) {
    var u = null;
    if (!x.old && x.made.slice(0, 7) === ym) { u = airUnits_(x); u.forEach(function(a) { dashInc_(made, a.series, a.qty); mt += a.qty; }); }
    if (ok && x.seiyaku.slice(0, 7) === ym) { (u = u || airUnits_(x)).forEach(function(a) { dashInc_(won, a.series, a.qty); wt += a.qty; }); }
    // 工事台数＝その月に工事・配達した見積（売上と同じ：工事済→工事日→即売日、今日まで）
    var d = x.old ? '' : (x.koji || x.sumi || (x.sokubai ? x.seiyaku : ''));
    if (d && d.slice(0, 7) === ym && d <= upto) { (u || airUnits_(x)).forEach(function(a) { dashInc_(done, a.series, a.qty); dt += a.qty; }); }
  });
  return { made: made, won: ok ? won : null, done: done, madeN: mt, wonN: ok ? wt : null, doneN: dt };
}

// ===== 二重の日報を消す（写真の列以外がすべて同じ行。先の行を残す。消した行は隠しシートに控える） =====
// ?action=deldup&pin=経営PIN（見るだけ）／&run=1 で消す
function deleteDupNippo_(run) {
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ss.getSheetByName('日報') || ss.getSheets()[0];
    var n = sh.getLastRow() - 1, w = sh.getLastColumn();
    var disp = sh.getRange(2, 1, n, Math.min(20, w)).getDisplayValues();
    var seen = {}, del = [];
    disp.forEach(function(r, i) {
      if (!r[0] || !r[1]) return;
      var k = r.join('\u0001');
      if (seen[k]) del.push({ row: i + 2, keep: seen[k], label: r[0] + ' ' + r[1] + ' ' + r[3] + ' ' + r[4] }); else seen[k] = i + 2;
    });
    if (run && del.length) {
      var bk = ss.getSheetByName('削除した二重日報');
      if (!bk) { bk = ss.insertSheet('削除した二重日報'); bk.appendRow(['消した日時', '元の行', '残した行'].concat(sh.getRange(1, 1, 1, w).getValues()[0])); bk.hideSheet(); }
      var now = new Date();
      del.forEach(function(d) { bk.appendRow([now, d.row, d.keep].concat(sh.getRange(d.row, 1, 1, w).getValues()[0])); });
      del.slice().sort(function(a, b) { return b.row - a.row; }).forEach(function(d) { sh.deleteRow(d.row); });
      try { var c = CacheService.getScriptCache(); c.removeAll(del.map(function(d) { return 'dash18_' + d.label.slice(0, 7); })); } catch (e) {}
    }
    return JSON.stringify({ run: !!run, count: del.length, rows: del }, null, 1);
  } finally { lock.releaseLock(); }
}

// 店の売上目標（千円）。月ごとに保存し、入っていない月は最後に入れた値を使う
function dashGoalGet_(ym) {
  var p = PropertiesService.getScriptProperties();
  return Number(p.getProperty('DASH_GOAL_' + ym) || p.getProperty('DASH_GOAL_DEFAULT') || 0);
}
function dashGoalSet_(ym, v) {
  v = Math.round(Number(v) || 0); if (!(v > 0)) return 0;
  var p = PropertiesService.getScriptProperties();
  p.setProperty('DASH_GOAL_' + ym, String(v)); p.setProperty('DASH_GOAL_DEFAULT', String(v));
  return v;
}

// ===== 人ごとの実績（2026-12-21 オーナー決定） =====
// 工事・配達＝その月に工事・配達した見積（売上と同じ日付：工事済→工事日、今日まで。その場販売は除く）。
//   やった人＝その日のカレンダーの担当者（予定に見積書が付いている／予定名とお客様名が合う）。2人なら半分ずつ。
//   カレンダーで見つからないものは「担当わからず」に出す
// 販売＝成約した見積（成約日→工事済→工事日。その場販売は販売日）を担当者1人に全額。キャンセルは除く
function dashWork_(ym) {
  var upto = dashUpto_(ym), E = GRAPH_E_MEMO_ || [], est = {};
  E.forEach(function(x) { est[x.no] = x; });
  var cal = graphCal_(ym + '-01', upto, ['高山', '伊藤', '服部', '会長']);
  var calErr = cal.filter(function(e) { return e.err; }).map(function(e) { return e.staff; });
  cal = cal.filter(function(e) { return !e.err; });
  var went = {};
  var add = function(no, d, st) { if (!st) return; var k = no + '|' + d; (went[k] = went[k] || {})[st] = 1; };
  var byDay = {};
  E.forEach(function(x) { [x.koji, x.sumi].forEach(function(d) { if (d && d.slice(0, 7) === ym) (byDay[d] = byDay[d] || []).push(x); }); });
  cal.forEach(function(e) {
    (e.files || []).forEach(function(f) { var m = String(f.title).match(/^(\d{6}-\d{6})/); if (m) add(m[1], e.date, e.staff); });
    if (GRAPH_SKIP.some(function(w) { return String(e.title).indexOf(w) >= 0; })) return;
    var k = graphNameKey_(e.title); if (k.length < 2) return;
    (byDay[e.date] || []).forEach(function(x) {
      if (x.cust.length >= 2 && (k.indexOf(x.cust) >= 0 || x.cust.indexOf(k) >= 0)) add(x.no, e.date, e.staff);
    });
  });
  var st = {}, none = { yen: 0, n: 0, list: [] };
  var P = function(n) { return st[n] = st[n] || { koji: 0, kojiN: 0, kojiList: [], han: 0, hanN: 0, hanList: [] }; };
  E.forEach(function(x) {
    if (x.old || x.cancel) return;
    // 工事・配達
    var d = x.koji || x.sumi;
    if (!x.sokubai && d && d.slice(0, 7) === ym && d <= upto) {
      var set = {};
      [x.koji, x.sumi].forEach(function(dd) { var s = dd && went[x.no + '|' + dd]; if (s) Object.keys(s).forEach(function(n) { set[n] = 1; }); });
      var who = Object.keys(set);
      if (who.length) who.forEach(function(n) { var p = P(n), y = x.total / who.length; p.koji += y; p.kojiN++; p.kojiList.push([d, x.name, x.kenmei + (who.length > 1 ? '（' + who.join('・') + '）' : ''), Math.round(y)]); });
      else { none.yen += x.total; none.n++; none.list.push([d, x.name, x.kenmei, x.total]); }
    }
    // 販売
    var s0 = x.seiyaku;
    if (s0 && s0.slice(0, 7) === ym && s0 <= upto) { var q = P(x.tan || '担当なし'); q.han += x.total; q.hanN++; q.hanList.push([s0, x.name, x.kenmei, x.total]); }
  });
  Object.keys(st).forEach(function(n) { st[n].koji = Math.round(st[n].koji / 1000); st[n].han = Math.round(st[n].han / 1000); });
  none.yen = Math.round(none.yen / 1000);
  return { staff: st, none: none, sei8: ym >= '2026-08', calErr: calErr };
}

// カレンダーの予定をこのGASが直接読む（公開URLを通さない）。終日の予定は除く。読めない人は {staff, err}
var GRAPH_CALS_ = { '高山': 'yawata51@gmail.com', '伊藤': 'yahata.itou@gmail.com', '服部': 'yahata.hattori@gmail.com' };
// 会長はメールアドレスを公開コードに書かず、自分のカレンダー一覧からハッシュで探す
var GRAPH_KAICHO_HASH_ = '599076b2d0c95fc89d924b243f31795a6d49619fd18f4eb9cf7ec860662170fd';
function graphKaichoId_() {
  var token = '';
  do {
    var r = Calendar.CalendarList.list({ maxResults: 250, showHidden: true, pageToken: token || undefined });
    var hit = (r.items || []).filter(function(c) {
      return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(c.id), Utilities.Charset.UTF_8)
        .map(function(x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('') === GRAPH_KAICHO_HASH_;
    })[0];
    if (hit) return hit.id;
    token = r.nextPageToken;
  } while (token);
  throw new Error('会長のカレンダーが一覧にありません');
}
function graphCal_(from, to, names) {
  var out = [];
  names.forEach(function(n) {
    var token = '', id = GRAPH_CALS_[n];
    do {
      var res;
      try {
        if (!id) id = graphKaichoId_();
        res = Calendar.Events.list(id, { timeMin: from + 'T00:00:00+09:00', timeMax: to + 'T23:59:59+09:00',
          singleEvents: true, orderBy: 'startTime', maxResults: 250, pageToken: token || undefined });
      } catch (err) { out.push({ staff: n, err: String(err) }); return; }
      (res.items || []).forEach(function(ev) {
        if (!ev.start || !ev.start.dateTime) return;
        out.push({ staff: n, date: ev.start.dateTime.slice(0, 10), title: ev.summary || '',
          files: (ev.attachments || []).map(function(a) { return { title: a.title || '' }; }) });
      });
      token = res.nextPageToken;
    } while (token);
  });
  return out;
}
