(function(){
'use strict';
const ref='ekgislctkribtztazvsd';
const centralTracks='札幌 函館 福島 新潟 東京 中山 中京 京都 阪神 小倉'.split(' ');
const localTracks='帯広 門別 盛岡 水沢 浦和 船橋 大井 川崎 金沢 笠松 名古屋 園田 姫路 高知 佐賀'.split(' ');
const trackGroups=[['JRA',centralTracks],['地方競馬',localTracks]];
const reasons={goal:'目標達成',miss:'不的中',manual:'任意終了'};
const $=s=>document.querySelector(s);
const main=$('main'), msg=$('#message'), dialog=$('dialog'), form=$('form');
const tabs=[...document.querySelectorAll('nav button')];
const yen=n=>n.toLocaleString('ja-JP')+'円';
const profit=n=>(n>0?'+':'')+yen(n);
const today=()=>new Date(Date.now()+32400000).toISOString().slice(0,10);
let db,uid,records=[],tab=0,busy=false,ready=false,expanded;
const table=()=>db.from('korogashi_challenges');
const lastKey=()=>`korogashi-${ref}-${uid}`;
function replay({initial,goal,races}){
  let balance=initial, reason=null;
  const seen=new Set();
  const lines=races.map((r,i)=>{
    const key=[r.day,r.track,r.number].join('/');
    if(seen.has(key)) throw Error('このレースは登録済みです。');
    seen.add(key);
    if(reason) throw Error('終了条件の後に記録があります。後続レースを先に修正してください。');
    if(r.stake>balance) throw Error(`${i+1}件目の購入金額が資金を超えています。`);
    const payout=r.stake/10*(r.odds??0);
    balance=balance-r.stake+payout;
    if(!Number.isSafeInteger(balance)) throw Error('金額が大きすぎます。');
    if(!r.odds) reason='miss';
    else if(balance>=goal) reason='goal';
    return {...r,payout,balance};
  });
  return {balance,lines,reason};
}
function stats(){
  const all=records.flatMap(c=>c.races);
  return trackGroups.map(([name,tracks])=>`<section><h2>${name} 競馬場別集計</h2><table><thead><tr><th>競馬場</th><th>購入回数</th><th>的中回数</th><th>的中率</th></tr></thead><tbody>${tracks.map(t=>{
    const races=all.filter(r=>r.track===t), hits=races.filter(r=>r.odds).length;
    return `<tr><td>${t}</td><td>${races.length}</td><td>${hits}</td><td>${races.length?(100*hits/races.length).toFixed(1)+'%':'—'}</td></tr>`;
  }).join('')}</tbody></table></section>`).join('');
}
const action=(name,title,i='')=>`<button type="button" data-action="${name}" data-index="${i}" class="${name==='add'?'primary':name.startsWith('delete')?'danger':''}">${title}</button>`;
const field=(title,value)=>`<div><small>${title}</small><b>${value}</b></div>`;
function card(c){
  const {balance,lines}=replay(c);
  const percent=Math.min(100,Math.floor(balance/c.goal*1000)/10);
  const hits=lines.filter(r=>r.odds).length;
  const summary=`<div class="grid">${field('開始資金',yen(c.initial))}${field('利益',profit(balance-c.initial))}${field('目標金額',yen(c.goal))}${field('連続的中',hits+'回')}</div>`;
  const history=`<h3>レース履歴 ・ ${lines.length}件</h3>${lines.map((r,i)=>`<article>
    <div class="row"><b>${r.day}　${r.track} ${r.number}R</b><b class="${r.odds?'hit':'miss'}">${r.odds?'的中 '+(r.odds/10).toFixed(1)+'倍':'不的中'}</b></div>
    <p class="muted">${r.ticket??'複勝'}　購入 ${yen(r.stake)}　払戻 ${yen(r.payout)}</p>
    <p>収支 ${profit(r.payout-r.stake)}　資金 ${yen(r.balance)}</p>
    ${action('edit','編集',i)}${action('deleteRace','削除',i)}</article>`).reverse().join('')}`;
  const controls=`<div class="actions row">${action('settings','設定を編集')}${action('deleteAll','記録全体を削除')}</div>`;
  if(c.ended) return `<details data-id="${c.id}" ${expanded===c.id?'open':''}><summary><b>${reasons[c.reason]}</b><small>${c.started} 〜 ${c.ended}</small><p>最終資金 ${yen(balance)}</p></summary>${summary}${controls}${history}</details>`;
  return `<div data-id="${c.id}"><section class="hero"><div class="row">現在資金<small>${c.started} 開始</small></div>
    <strong>${yen(balance)}</strong><div class="row"><span>あと ${yen(c.goal-balance)}</span><b>達成率 ${percent}%</b></div>
    <progress aria-label="目標達成率" max="100" value="${percent}"></progress>${summary}
    ${action('add','レース結果を記録')}<div class="actions row">${action('settings','設定を編集')}${action('end','任意終了')}</div></section>
    <section>${history}<div class="actions">${action('deleteAll','記録全体を削除')}</div></section></div>`;
}
function amountButtons(name, increments){
  const buttons=increments.map(([value,label])=>
    `<button type="button" data-amount="${value}">${label}</button>`).join('');
  return `<div class="amount-buttons" data-field="${name}">${buttons}<button type="button" data-amount="0">クリア</button></div>`;
}
function applyAmount(event){
  const button=event.target.closest('button[data-amount]');
  if(!button)return false;
  const input=button.form.elements.namedItem(button.parentElement.dataset.field);
  const increment=Number(button.dataset.amount);
  const next=increment===0?0:Number(input.value)+increment;
  if(Number.isSafeInteger(next))input.value=next===0?'':String(next);
  return true;
}
function settings(c){
  return `<h2>${c?'設定を編集':'チャレンジを開始'}</h2>
  <label>開始資金（円）<input required inputmode="numeric" pattern="[0-9]+" name="initial" value="${c?.initial??''}"></label>
  ${amountButtons('initial',[[100,'＋100'],[1000,'＋1,000'],[10000,'＋1万']])}
  <label>目標金額（円）<input required inputmode="numeric" pattern="[0-9]+" name="goal" value="${c?.goal??''}"></label>
  ${amountButtons('goal',[[1000,'＋1,000'],[10000,'＋1万'],[100000,'＋10万']])}
  <button class="primary">${c?'保存する':'開始する'}</button>`;
}
function render(){
  tabs.forEach((b,i)=>b.setAttribute('aria-current',String(tab===i)));
  const current=records.find(c=>!c.ended);
  const past=records.filter(c=>c.ended).sort((a,b)=>b.ended.localeCompare(a.ended));
  main.innerHTML=tab===2?stats():tab===1?past.map(card).join('')||'<section>終了した記録はありません。</section>':
    current?card(current):`<section><form>${settings()}</form></section>`;
}
function options(list,value){
  return list.map(v=>`<option ${v===value?'selected':''}>${v}</option>`).join('');
}
function raceForm(r){
  let last;
  try{last=localStorage.getItem(lastKey())}catch{}
  const selectedTrack=r?.track??last??records[0]?.races.at(-1)?.track;
  const trackOptions=trackGroups.map(([name,tracks])=>
    `<optgroup label="${name}">${options(tracks,selectedTrack)}</optgroup>`).join('');
  return `<h2>${r?'レースを編集':'レース結果を記録'}</h2>
  <label>日付<input required type="date" name="day" max="${today()}" value="${r?.day??today()}"></label>
  <div class="grid"><label>競馬場<select name="track">${trackOptions}</select></label>
  <label>レース番号<select name="number">${options(Array.from({length:12},(_,i)=>i+1+'R'),r?.number+'R')}</select></label></div>
  <div class="grid"><label>購入金額（100円単位）<input required name="stake" inputmode="numeric" pattern="[0-9]+" value="${r?.stake??''}"></label>
  <label>結果<select name="result" required><option value="">選択してください</option>${options(['的中','不的中'],r?(r.odds?'的中':'不的中'):'')}</select></label></div>
  ${amountButtons('stake',[[100,'＋100'],[1000,'＋1,000'],[5000,'＋5,000'],[10000,'＋1万']])}
  <label class="ticket">券種<select name="ticket">${options(['複勝','単勝','馬連','ワイド'],r?.ticket??'複勝')}</select></label>
  <fieldset id="odds" hidden><legend>確定オッズ</legend>
    <div class="row"><output for="odds-range" id="odds-value"></output>
    <button type="button" id="odds-expand">範囲を広げる</button></div>
    <div class="odds-controls">
      <button type="button" id="odds-down" aria-label="0.1倍下げる">−</button>
      <input type="range" id="odds-range" name="odds" aria-label="確定オッズ" min="0.9" max="${Math.max(10,r?.odds/10||0)}" step="0.1" value="${r?.odds?r.odds/10:0.9}">
      <button type="button" id="odds-up" aria-label="0.1倍上げる">＋</button>
    </div></fieldset>
  <button class="primary">保存する</button>`;
}
function warn(message){
  (dialog.open?$('dialog p'):msg).textContent=message;
}
function lock(value){
  busy=value;
  main.inert=dialog.inert=value;
  tabs.forEach(b=>b.disabled=value);
}
async function refresh(){
  const rows=[];
  for(let i=0;;i+=100){
    const {data,error}=await table().select('*').eq('owner_id',uid).order('created_at',{ascending:false}).order('id').range(i,i+99);
    if(error)throw error;
    rows.push(...data);
    if(data.length<100)break;
  }
  records=rows;
  render();
  ready=true;
}
async function save(c,patch,last){
  if(busy||!ready)return;
  if(patch){
    const {initial,goal}={...c,...patch};
    if(!Number.isSafeInteger(initial)||initial<1||!Number.isSafeInteger(goal)||goal<=initial)return warn('開始資金は1円以上、目標は開始資金より大きい整数で入力してください。');
    if(c){
      let reason;
      try{reason=replay({...c,...patch}).reason}catch(e){return warn(e.message)}
      if(c.ended&&!reason&&c.reason!=='manual'&&!confirm('終了条件から外れるため、任意終了として履歴に残しますか？'))return;
    }
  }
  lock(true);
  msg.textContent='保存中…';
  let saved;
  try{
    const operation=!c?table().insert({...patch,id:crypto.randomUUID()}):
      (patch?table().update({...patch,revision:c.revision+1}):table().delete())
      .eq('id',c.id).eq('owner_id',uid).eq('revision',c.revision);
    const {data,error}=await operation.select().single();
    if(error||!data)throw error;
    saved=data;
    if(last)try{localStorage.setItem(lastKey(),last)}catch{}
    if(patch&&saved.ended){tab=1;expanded=saved.id}
  }catch{
    msg.textContent='保存結果を確認できません。最新の記録を確認してから再入力してください。';
  }finally{
    dialog.close();
    if(saved)msg.textContent=!patch?'削除しました。':saved.ended?`保存しました ・ ${reasons[saved.reason]}`:'保存しました。';
    try{await refresh()}catch{failure()}
    lock(false);
  }
}
function failure(){
  ready=false;
  main.innerHTML='<button onclick="location.reload()">再読み込み</button>';
  msg.textContent='通信状態を確認し、最新の記録を読み込んでください。';
}
function submit(event,c,race,index){
  event.preventDefault();
  const v=Object.fromEntries(new FormData(event.target));
  if(!race)return save(c,{initial:Number(v.initial),goal:Number(v.goal)});
  const stake=Number(v.stake), odds=v.result==='的中'?Math.round(Number(v.odds)*10):null;
  if(!Number.isSafeInteger(stake)||stake<100||stake%100)return warn('購入金額は100円単位で入力してください。');
  if(odds!==null&&(!Number.isSafeInteger(odds)||odds<10))return warn('オッズは1.0倍以上、小数第1位までです。');
  const races=c.races.slice();
  races[index]={day:v.day,track:v.track,number:parseInt(v.number,10),stake,odds,ticket:v.ticket??'複勝'};
  races.sort((a,b)=>a.day.localeCompare(b.day));
  save(c,{races},v.track);
}
main.onsubmit=e=>submit(e);
form.onclick=applyAmount;
main.onclick=e=>{
  if(applyAmount(e))return;
  const button=e.target.closest('[data-action]');
  if(!button||busy)return;
  const c=records.find(x=>x.id===button.closest('[data-id]').dataset.id);
  const {action,index}=button.dataset;
  const i=index===''?c.races.length:Number(index);
  if(action==='end')return confirm('現在の資金で終了しますか？')&&save(c,{manual:true});
  if(action==='deleteAll')return confirm('チャレンジと全レースを削除しますか？ 元に戻せません。')&&save(c,null);
  if(action==='deleteRace')return confirm('このレースを削除しますか？')&&save(c,{races:c.races.filter((_,n)=>n!==i)});
  const race=action!=='settings';
  form.innerHTML=race?raceForm(c.races[i]):settings(c);
  if(race){
    const result=form.elements.result;
    const slider=$('#odds-range');
    const display=$('#odds-value');
    const expand=$('#odds-expand');
    function updateOdds(){
      const value=slider.valueAsNumber;
      const label=value<1?'未選択':value.toFixed(1)+'倍';
      display.textContent=label;
      slider.setAttribute('aria-valuetext',label);
      slider.setCustomValidity(value<1?'確定オッズを選んでください。':'');
      $('#odds-down').disabled=value<=1;
      expand.textContent=Number(slider.max).toLocaleString('ja-JP')+'倍まで ▸ 拡大';
    }
    slider.oninput=updateOdds;
    expand.onclick=()=>{
      slider.max=String(Math.min(Number.MAX_SAFE_INTEGER/10,Number(slider.max)*10));
      updateOdds();
    };
    $('#odds-up').onclick=()=>{
      if(slider.valueAsNumber===Number(slider.max))expand.onclick();
      slider.stepUp();
      updateOdds();
    };
    $('#odds-down').onclick=()=>{slider.stepDown();updateOdds()};
    updateOdds();
    result.onchange=()=>{
      $('#odds').hidden=result.value!=='的中';
      slider.disabled=$('#odds').hidden;
    };
    result.onchange();
  }
  form.onsubmit=event=>submit(event,c,race,i);
  $('dialog p').textContent='';
  dialog.showModal();
};
$('#cancel').onclick=()=>dialog.close();
tabs.forEach((b,i)=>b.onclick=()=>{
  if(ready&&!busy){tab=i;expanded=null;msg.textContent='';render()}
});
async function init(){
  if(window.CPL_SUPABASE_URL!==`https://${ref}.supabase.co`||!/^sb_publishable_[\w-]+$/.test(window.CPL_SUPABASE_KEY))throw Error();
  db=window.supabase.createClient(window.CPL_SUPABASE_URL,window.CPL_SUPABASE_KEY,
    {auth:{storageKey:`cpl-web-${ref}-research-v1-auth`}});
  const {data,error}=await db.auth.getSession();
  if(error)throw error;
  if(!data.session)return location.replace('./');
  uid=data.session.user.id;
  db.auth.onAuthStateChange((_,s)=>{
    if(s?.user.id!==uid){main.replaceChildren();dialog.close();location.replace('./')}
  });
  await refresh();
  msg.textContent='';
}
window.onpageshow=e=>{if(e.persisted)location.reload()};
init().catch(failure);
})();
