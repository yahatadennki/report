const {page,R,extra}=require('./tejun-lib.js');const fs=require('fs');
const f=R+'aircon-manual.html';
let a=fs.readFileSync(f,'utf8');const crlf=a.includes('\r\n');a=a.replace(/\r\n/g,'\n');
const UPDATE=a.includes('class="prep"'); // 2回目からは準備編だけ差し替える（作業編はさわらない）
// 作業編（legend〜最後）は一切さわらない。準備編だけを、そのライブラリで作って差し込む
const tmp=page({title:'エアコン取付工事',sub:'',
 check:{before:[
   ['室内機の取付位置','壁の下地（間柱）、上と左右のすき間'],
   ['配管の通り道と穴の位置','今の穴が使えるか、新しく穴をあけるか'],
   ['室外機の置き場所','地面・ベランダ・屋根置き・壁面。架台がいるか'],
   ['配管の長さ','延長配管が何m いるか'],
   ['電源','専用コンセントか、100V・200V、コンセントの形'],
   ['取り替えか','古いエアコンの取り外しと引き取り'],
   ['化粧カバー','いるか、色と長さ'],
   ['高さ','脚立で届くか、2階以上の室外機']],
  site:[
   ['写真と同じか','据付位置・配管ルート・室外機置き場'],
   ['専用回路と電圧','ブレーカーとコンセントで確かめる'],
   ['壁の中','柱・配線・水道管の位置（穴あけの前に）'],
   ['室外機のまわり','風通し、吹き出した風が当たらないか'],
   ['運び入れる道','玄関から部屋まで、ぶつけそうなところ']]},
 bring:{zai:[['エアコン本体','室内機・室外機・リモコン・据付板'],'延長配管','2㍉3芯（Fケーブル）','断熱ドレン・ドレンホース','化粧カバー（ダクト）一式','スリーブ・パテ','プラ台・架台・ブロック','ビス・ビスケース','養生マット・シート','ゴミ袋'],
  kogu:['手袋','脚立','コアドリル','水平器','トルクレンチ','ゲージ・真空ポンプ','フレアツール・パイプカッター','インパクトドライバー','のこぎり（化粧カバー用）','メジャー','ガス漏れ検知器（石鹸水）']},
 legend:true,phases:[],warn:''});
const p0=tmp.indexOf('<div class="prep">'),p1=tmp.indexOf('<div class="part pb">');
const p2=tmp.indexOf('</p>',p1)+4;
const prep=tmp.slice(p0,p2).replace('上から順に。左＝工事手順（作業者）／右＝補助手順（サポート）。','大きな手順1〜6を上から順に。左＝工事手順（作業者）／右＝補助手順（サポート）。');
const anchor='  <div class="legend">';
if(a.split(anchor).length!==2)throw 'legend';
if(UPDATE){
  const q0=a.indexOf('<div class="prep">'),q1=a.indexOf(anchor);
  a=a.slice(0,q0)+prep+'\n'+a.slice(q1);
  const c0=a.indexOf('\n  .part{'),c1=a.indexOf('</style>');
  a=a.slice(0,c0)+extra+a.slice(c1);
}else a=a.replace(anchor,'  '+prep+'\n'+anchor);
// ヘッダーの説明は2部構成に合わせて一言だけ
a=a.replace('<p class="head__sub">大きな手順1〜6を上から順に。左＝工事手順（作業者）／右＝補助手順（サポート）。</p>','<p class="head__sub">第1部 準備編（確認するところ・持ち物）／第2部 作業編。</p>');
if(!UPDATE)a=a.replace('</style>',extra+'</style>');
fs.writeFileSync(f,crlf?a.replace(/\n/g,'\r\n'):a);console.log('ok aircon');

// ポータルのボタンは manual.html で直接管理（ここでは触らない）
