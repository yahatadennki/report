const fs=require('fs');
const R='C:/Users/KouichiTakayama/OneDrive/デスクトップ/himawari-report/';
const air=fs.readFileSync(R+'aircon-manual.html','utf8').replace(/\r\n/g,'\n');
let st=air.slice(air.indexOf('<style>'),air.indexOf('</style>'));
const cut=st.indexOf('\n  .part{');if(cut>0)st=st.slice(0,cut); // エアコン側に入れた準備編の分は二重にしない
const extra=`
  .part{display:flex;align-items:center;gap:10px;margin:22px 0 4px;}
  .part__no{background:var(--sun);color:#3a2600;font-weight:800;font-size:13px;border-radius:999px;padding:3px 12px;}
  .part__t{font-size:20px;font-weight:800;color:var(--ink);margin:0;}
  .part__s{font-size:12.5px;color:var(--ink-soft);margin:0 2px 6px;}
  .box{background:var(--card);border:1px solid var(--line);border-radius:10px;overflow:hidden;margin-top:10px;}
  .box__h{font-weight:800;font-size:14.5px;padding:8px 14px;border-bottom:1px solid var(--line);background:var(--paper);}
  .grid2{display:grid;grid-template-columns:1fr 1fr;}
  .grid2>div{padding:10px 14px;}
  .grid2>div+div{border-left:1px solid var(--line);}
  .sub-h{display:inline-block;font-size:11.5px;font-weight:800;padding:2px 9px;border-radius:999px;background:var(--kouji-bg);color:var(--kouji-fg);margin-bottom:6px;}
  .sub-h.g{background:var(--hojo-bg);color:var(--hojo-fg);}
  .chk{list-style:none;margin:0;padding:0;}
  .chk li{font-size:13px;margin:5px 0;padding-left:22px;position:relative;}
  .chk li::before{content:"";position:absolute;left:0;top:3px;width:13px;height:13px;border:1.6px solid var(--ink-soft);border-radius:3px;}
  .chk li small{display:block;color:var(--ink-soft);font-size:11.5px;}
  .one{padding:11px 14px;}
  .one ul{margin:0;padding-left:18px;}
  .one li{font-size:13.5px;margin:4px 0;}
  .tip{color:var(--ink-soft);font-size:12.5px;margin:5px 0 0;}
  .col .tip{font-size:12px;}
  .tag{font-size:11px;font-weight:800;background:var(--hojo-bg);color:var(--hojo-fg);border-radius:999px;padding:2px 9px;margin-left:auto;white-space:nowrap;}
  .pb{break-before:page;}
  .daihyo{background:var(--card);border:1px dashed var(--line);border-radius:8px;padding:7px 12px;font-size:12.5px;color:var(--ink-soft);margin:12px 0 0;}
  .cols2{padding:10px 14px;columns:2;column-gap:28px;}
  .cols2 .chk li{break-inside:avoid;}
  @media(max-width:560px){.cols2{columns:1;}}
  .intro{background:var(--card);border:2px solid var(--sun);border-radius:10px;padding:12px 16px;margin-top:14px;}
  .intro__h{font-weight:800;font-size:16px;margin:0 0 6px;}
  .intro p{font-size:13.5px;margin:4px 0;}
  .intro ul{margin:4px 0;padding-left:20px;font-size:13.5px;}
  .cardlink{font-size:12.5px;margin:8px 0 0;display:flex;flex-wrap:wrap;gap:6px;align-items:center;}
  .cardlink a{text-decoration:none;color:var(--kouji-fg);background:var(--kouji-bg);border-radius:999px;padding:2px 10px;font-weight:700;}
  @media(max-width:560px){.grid2{grid-template-columns:1fr;}.grid2>div+div{border-left:0;border-top:1px solid var(--line);}}
  @media print{.part{margin-top:6px;}.box{break-inside:avoid;}.prep{zoom:.71}.prep .chk li{margin:3px 0}}
`;
const css=st+extra+'</style>';
const esc=s=>s;
const chk=(items)=>'<ul class="chk">'+items.map(x=>{const [a,b]=Array.isArray(x)?x:[x,''];return '<li>'+a+(b?'<small>'+b+'</small>':'')+'</li>';}).join('')+'</ul>';
const list=(items)=>'<ul>'+items.map(x=>'<li>'+x+'</li>').join('')+'</ul>';
function page({title,file,sub,check,bring,legend,phases,warn,cols,eyebrow,intro,prepNote,beforeLabel,titleSuffix}){
  const cardLinks=s=>(s.cards||[]).length?'<p class="cardlink">🃏 カードで確かめる：'+s.cards.map(c=>'<a href="'+c[0]+'">'+c[1]+'</a>').join('')+'</p>':'';
  const L=cols||['工事','作業者'];
  let n=0;
  const ph=phases.map(p=>`  <div class="phase">${p.t}</div>
  <div class="steps">
${p.steps.map(s=>{n++;return `    <div class="step">
      <div class="step__no"><span class="step__num">${n}</span><span class="step__title">${s.t}</span>${s.tag?'<span class="tag">'+s.tag+'</span>':''}</div>
${s.k?`      <div class="cols">
        <div class="col kouji"><span class="col__h">${L[0]}</span>${list(s.k)}${(s.kt||[]).map(x=>'<p class="tip">💡 '+x+'</p>').join('')}${cardLinks(s)}</div>
        <div class="col hojo"><span class="col__h">補助</span>${list(s.h)}</div>
      </div>`:`      <div class="one">${list(s.d)}${(s.tip||[]).map(x=>'<p class="tip">💡 '+x+'</p>').join('')}${cardLinks(s)}</div>`}
    </div>`;}).join('\n')}
  </div>`).join('\n');
  return `<!DOCTYPE html>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title} 手順書｜ヤハタ電機商会</title>
${css}

<div class="toolbar" style="justify-content:space-between;"><a class="back-portal" href="manual.html" style="font-size:13px;padding:8px 16px;border-radius:7px;border:1px solid var(--line);background:var(--card);color:var(--ink);text-decoration:none;">&larr; ポータルへ戻る</a><button onclick="window.print()">🖨️ 印刷 / PDF保存</button></div>

<div class="wrap">
  <div class="head">
    <p class="head__eyebrow">ヤハタ電機商会　${eyebrow||'工事手順書'}</p>
    <h1 class="head__title">${title}${titleSuffix===undefined?' 手順書':titleSuffix}</h1>
    <p class="head__sub">${sub}</p>
  </div>

  <div class="prep">
  <p class="daihyo">📌 これは<b>代表的な作業手順</b>です。機種や現場によってちがうところは、その機種の取扱説明書・施工説明書で確かめてください。</p>
${intro?'  <div class="intro"><p class="intro__h">'+intro.h+'</p>'+intro.body+'</div>\n':''}
  <div class="part"><span class="part__no">第1部</span><h2 class="part__t">準備編</h2></div>
  <p class="part__s">${prepNote||'見積のときにサービススタッフが撮った下見写真で確かめてから出かけます。現場に着いたら、もう一度見ます。'}</p>

  <div class="box"><div class="box__h">① ${beforeLabel||'📷 下見の写真で確かめる（お伺いする前に）'}</div>
    <div class="cols2">${chk(check.before)}</div>
  </div>

  <div class="box"><div class="box__h">② 🎒 持ち物</div><div class="grid2">
    <div><span class="sub-h">${(bring.labels||[])[0]||"📦 材料"}</span>${chk(bring.zai)}</div>
    <div><span class="sub-h g">${(bring.labels||[])[1]||"🔧 工具"}</span>${chk(bring.kogu)}</div>
  </div></div>

  <div class="box"><div class="box__h">③ 🏠 現場に着いたら（作業の前に）</div>
    <div class="cols2">${chk(check.site)}</div>
  </div>
  </div>

  <div class="part pb"><span class="part__no">第2部</span><h2 class="part__t">作業編</h2></div>
  <p class="part__s">${legend?'上から順に。左＝'+L[0]+'手順（'+L[1]+'）／右＝補助手順（サポート）。':'上から順に進めます。'}</p>
${legend?`  <div class="legend">
    <span><i class="k"></i>${L[0]}手順（${L[1]}）</span>
    <span><i class="h"></i>補助手順（サポート）</span>
  </div>
`:''}${ph}

  <div class="warn">
    <b>⚠ 大事なところ</b>
    ${warn}
  </div>
</div>
`;
}


module.exports={page,css,chk,list,R,extra};
