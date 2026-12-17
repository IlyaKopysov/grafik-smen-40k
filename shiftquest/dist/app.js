'use strict';
const S=Shifts, $=s=>document.querySelector(s), main=$('#app'), modal=$('#modal');
const icons={
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 14h1m3 0h1m3 0h1m-9 3h1m3 0h1"/>',
  evolution:'<path d="M12 2 3.8 5v6.2C4 16.8 9.4 20.7 12 22c2.6-1.3 8-5.2 8.2-10.8V5L12 2Z"/><path d="m8.6 9.5 3.4-2 3.4 2m-6.8 4 3.4-2 3.4 2"/>',
  stats:'<path d="M4 20V12M12 20V4m8 16V8" stroke-width="3"/>',
  settings:'<circle cx="12" cy="12" r="3.3"/><path d="M10 2h4l.7 2.5 2 .9 2.5-1.1 2.1 3.5-1.9 1.8.2 2.6 2 1.7-1.8 3.7-2.6-.6-2 1.5-.3 2.5-4.1.5L9.7 19l-2.2-1.2-2.7.7-2-3.5 1.8-2-.1-2.6-2-1.5 1.6-3.7 2.8.3 2-1z"/>',
  left:'<path d="m15 6-6 6 6 6"/>',right:'<path d="m9 6 6 6-6 6"/>',down:'<path d="m6 9 6 6 6-6"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>', plus:'<path d="M12 5v14M5 12h14"/>',
  sun:'<circle cx="12" cy="12" r="4.3" fill="currentColor"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.5 1.5m11.2 11.2 1.5 1.5M4.9 19.1l1.5-1.5M17.6 6.4l1.5-1.5" stroke-width="2.3"/>',
  moon:'<path d="M20 14.3A9 9 0 0 1 9.6 3.8 8.7 8.7 0 1 0 20 14.3Z" fill="currentColor"/><path d="M16.5 3.5v5m-2.5-2.5h5"/>',
  check:'<path d="m5 12 4.5 4.5L19 7" stroke-width="2.7"/>',
  done:'<circle cx="12" cy="12" r="9.3"/><path d="m8 12 2.7 2.6L16 9"/>',
  repeat:'<path d="M4 11V9a3 3 0 0 1 3-3h12l-3.5-3.5M19 6l-3.5 3.5M20 13v2a3 3 0 0 1-3 3H5l3.5 3.5M5 18l3.5-3.5"/>',
  edit:'<path d="m14 5 5 5m-2-8 5 5L8 21H3v-5Z"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  off:'<path d="M4 8h13v6a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6zM17 9h1a3 3 0 0 1 0 6h-1M7 3v2m4-2v2m4-2v2"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/>',
  download:'<path d="M12 3v12l5-5m-5 5-5-5M4 16v4h16v-4"/>',
  upload:'<path d="M12 16V4l5 5m-5-5L7 9M4 16v4h16v-4"/>',
  trash:'<path d="M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15m-9 5v5m4-5v5"/>',
  trophy:'<path d="M7 3h10v7a5 5 0 0 1-10 0ZM7 5H3v2a5 5 0 0 0 4 5m10-7h4v2a5 5 0 0 1-4 5m-5 3v5m-4 1h8"/>'
};
function icon(id){return `<svg class="ico ${id}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[id]}</svg>`}
const safe=v=>String(v??'').replace(/[<>"'&]/g,k=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[k]));
const key='smena-app-v1', today=()=>S.key(), mOf=k=>k.slice(0,7), iso=k=>new Date(k+'T12:00:00'),
  fmt=(k,o={day:'numeric',month:'long'})=>iso(k).toLocaleDateString('ru-RU',o),
  cap=s=>s[0].toUpperCase()+s.slice(1), pad=n=>String(n).padStart(2,'0');
const days=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'], months=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const noun=(n,v=['смена','смены','смен'])=>v[n%100>10&&n%100<15?2:n%10===1?0:n%10>=2&&n%10<=4?1:2];
const units=n=>n+' '+noun(n);
const hours=m=>(m>=60||!m?Math.floor(m/60)+' ч':'')+(m%60?' '+(m%60)+' мин':'');
const slot=s=>s.start+' – '+s.end+(s.end<=s.start?' (+1)':'');
const typeName=s=>s?(s.type==='day'?'Дневная смена':s.type==='night'?'Ночная смена':'Смена'):'Выходной';
const typeIcon=s=>s?(s.type==='day'?'sun':s.type==='night'?'moon':'clock'):'off';
const shiftType=(start,end)=>end<=start||start>='18:00'||start<'05:00'?'night':'day';
const defaultShift={type:'day',start:'09:00',end:'21:00'};
const pageNames={calendar:'График',evolution:'Герой',stats:'Статистика'};
const flash=$('#toast');
let notifyHandle, timeHandle, undo=null;
let view='calendar', month=mOf(today()), nowDay=today(), db, live, installEvent=null, faction='', biographyLevel=0;
function notify(msg,canUndo=false){
  clearTimeout(notifyHandle); flash.hidden=false;
  flash.innerHTML=`<span>${safe(msg)}</span>${canUndo?'<button data-action="undo">Отменить</button>':''}`;
  notifyHandle=setTimeout(()=>{flash.hidden=true},canUndo?7600:4600)
}
function warn(){ $('#warning').hidden=false; }
function save(){
  try{localStorage.setItem(key,JSON.stringify(db)); $('#warning').hidden=true}catch{warn()}
}
function readDb(){
  try{
    const raw=localStorage.getItem(key);
    if(raw){const d=JSON.parse(raw); if(S.valid(d.entries)){delete d.draft;return d;} warn()}
  }catch{warn()}
  return {entries:{},plans:{},seen:0};
}
function localSchedule(){
  const data=readDb();
  // Only a previously installed v1.0/1.1 calendar has no planning records.
  // Never apply this migration to the contents of imported JSON.
  if(!data.plans)data.plans=S.record(data.entries,{},-Infinity);
  return data;
}
db=localSchedule();
function update(next,message,goTo){
  undo=db;
  db={...next,plans:S.record(next.entries,db.plans),seen:db.seen};
  if(goTo){month=mOf(goTo);view='calendar'}
  modal.close(); const delta=repaint(); save();
  if(goTo)window.scrollTo(0,0);
  notify(delta||message,true);
}
function button(action,label,svg,style='ghost'){
  return `<button type="button" class="${style}" data-action="${action}" aria-label="${label}">${svg?icon(svg):''}${style.includes('icon')?'':label}</button>`;
}
function monthBar(){
  return `<div class="monthbar"><h1>${months[Number(month.slice(5))-1]} <span>${month.slice(0,4)}</span></h1>
   <div class="toolbar">${button('today','Сегодня',null,'text todayBtn')+button('prev','Предыдущий месяц','left','icon flat')+button('next','Следующий месяц','right','icon flat')}</div></div>`
}
const rubles=new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',minimumFractionDigits:0,maximumFractionDigits:2});
const fractional=new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',minimumFractionDigits:2,maximumFractionDigits:2});
const money=k=>(k%100?fractional:rubles).format(k/100);
function parsePay(raw){
  const value=raw.trim().replace(/\s/g,'').replace(',','.');
  if(!value)return 0;
  if(!/^\d{1,9}(?:\.\d{0,2})?$/.test(value))return null;
  const [whole,part='']=value.split('.');
  return Number(whole)*100+Number(part.padEnd(2,'0'));
}
function income(full=false){
  const totals=S.earnings(db.entries,month);
  return `<button class="income ${full?'detail':''}" data-go="stats" ${full?'disabled':''}>
    <span><small>Заработано</small><strong>${money(totals.earned)}</strong></span>
    <span><small>План на месяц</small><strong>${money(totals.planned)}</strong></span>
    ${full?'':icon('right')}
   </button>`
}
function calendar(){
  const start=month+'-01', offset=(iso(start).getDay()+6)%7;
  const count=new Date(iso(start).getFullYear(),iso(start).getMonth()+1,0).getDate();
  const length=Math.ceil((count+offset)/7)*7;
  let cells='';
  for(let i=0;i<length;i++){
    const date=S.add(start,i-offset), out=mOf(date)!==month, s=db.entries[date], status=S.status(date,s), state=s?(status==='done'?'done':typeIcon(s)):'empty';
    const current=date===today(), body=state!=='empty'?icon(state):'';
    const label=fmt(date)+' • '+typeName(s)+(s?' '+slot(s):'')+(state==='done'?' • Завершена':'');
    cells+=`<button data-day="${date}" aria-label="${label}" ${current?'aria-current="date"':''} class="cell ${state} ${out?'out':''} ${current?'now':''}">
      <span>${Number(date.slice(8))}</span>${out?'':body}</button>`
  }
  return `<section class="panel cal">${monthBar()}<div class="week">${days.map(d=>'<span>'+d+'</span>').join('')}</div>
    <div class="grid" style="--weeks:${length/7}">${cells}</div>
    <div class="legend"><span>${icon('sun')}День</span><span>${icon('moon')}Ночь</span><span>${icon('done')}Пройдено</span><span><i></i>Выходной</span></div>
    ${Object.keys(db.entries).length?income():''}
    </section>`
}
function art(level,progress=0){
  let a=Roster.get(level), p=a.idx;
  return `<div aria-hidden="true" class="art"><div class="image" style="background-image:url(${a.sheet}.webp);background-position:${p%3*50}% ${Math.floor(p/3)*50}%;filter:hue-rotate(${(progress*29)%360}deg) saturate(${100+progress%3*13}%)"></div></div>`
}
const xpText=n=>n.toLocaleString('ru-RU')+' XP';
const factor=level=>'×'+(S.rank(level).gain/100).toLocaleString('ru-RU');
function hero(){
  const {level,progress,need}=live, a=Roster.get(level), maxed=!need;
  return `<button class="hero panel ${maxed?'maxed':''}" data-level="${level}" aria-label="Прочитать историю героя, ${a.name}, уровень ${level}, множитель опыта ${factor(level)}">
     ${art(level,progress)}<div class="hero-text ${a.name.length>12?'long':''}"><div class="badge">${icon('evolution')} Уровень ${level}<span class="factor" aria-label="Множитель опыта ${factor(level)}">${factor(level)}</span></div><h2>${a.name}</h2><p>${a.group}</p>
     <div class="road"><div>${maxed?'<b>Высший уровень</b>':`<span>До ур. ${level+1}</span><b>${progress} / ${need}</b>`}</div><i><em style="width:${maxed?100:100*progress/need}%"></em></i></div></div>
   </button>`;
}
function shortDay(k){return k===today()?'Сегодня':k===S.add(today(),1)?'Завтра':fmt(k)}
function emptyPanel(){
  return `<section class="panel emptyPlan"><div class="miniIcon">${icon('calendar')}</div><div><h3>Смен пока нет</h3><span>Нажми на дату</span></div>${button('pattern','Шаблоны','repeat','solid')}</section>`
}
function emptySummary(){
  const m=months[Number(month.slice(5))-1];
  return `<section class="panel upcoming blankSummary"><h2>${m} · Итоги</h2>${income()}
    <p class="muted">Укажи оплату при добавлении смены. После её окончания сумма появится в заработке.</p></section>`;
}
function todayPanel(){
  let k=live.active||today(), s=db.entries[k], status=S.status(k,s);
  let msg=s?slot(s):'Смен на сегодня нет';
  if(s?.pay)msg+=' · '+money(s.pay);
  if(s&&status==='active')msg+=' · Идёт';
  if(s&&status==='done')msg+=live.doneKeys.includes(k)?' · Зачтена':' · Без опыта';
  return `<section class="panel dayBox"><div class="line"><h2>Сегодня, ${fmt(today())}</h2>${button('pattern','Шаблон','repeat','text accent')}</div>
    <button class="dayrow" data-day="${k}"><span class="miniIcon ${typeIcon(s)}">${icon(typeIcon(s))}</span><span><strong>${typeName(s)}</strong><small>${msg}</small></span>${icon('edit')}</button>
    ${s?.note?'<p class="note">'+safe(s.note)+'</p>':''}</section>`
}
function upcoming(){
  const dates=Object.keys(db.entries).filter(d=>d>=today()&&S.status(d,db.entries[d])!=='done').sort().slice(0,3);
  const title='Ближайшие смены';
  return `<section class="panel upcoming"><h2>${title}</h2>${dates.map(d=>`<button class="soon" data-day="${d}"><span class="miniIcon ${typeIcon(db.entries[d])}">${icon(typeIcon(db.entries[d]))}</span><span>${shortDay(d)}<small>${cap(fmt(d,{weekday:'long'}))}</small></span><b>${slot(db.entries[d])}</b>${icon('right')}</button>`).join('')||'<p class="muted">Добавь смену, выбрав дату в календаре.</p>'}
   </section>`
}
function dashboard(){
  const empty=Object.keys(db.entries).length===0;
  return `<div class="layout">${calendar()}${hero()}${empty?emptyPanel()+emptySummary():todayPanel()+upcoming()}</div>`;
}
function collectionLevels(){
  const levels=Array.from({length:Roster.list.length},(_,i)=>i+1);
  return faction?levels.filter(n=>Roster.get(n).group===faction):levels;
}
function galleryItems(){
  let list='', prev='';
  for(const l of collectionLevels()){
    const f=Roster.get(l), isNow=live.level===l, got=l<live.level;
    if(f.group!==prev&&!faction)list+=`<h3 class="faction">${prev=f.group}</h3>`;
    list+=`<button class="species ${isNow?'current':''} ${got?'earned':''}" data-level="${l}">
      ${art(l,isNow?live.progress:0)}
      <span><small>Ур. ${l} ${!got&&!isNow?icon('lock'):got?icon('check'):''}</small>${f.name}</span></button>`;
  }
  return list;
}
function evolution(){
  const level=live.level, a=Roster.get(level+1), maxed=!live.need;
  const filters=Array.from(new Set(Roster.list.map(f=>f.group)));
  return `<div class="layout secondary evolution"><section class="panel collection">
    <div class="line"><h1>Галерея героев</h1><span class="counter">${Roster.list.length} портретов</span></div>
    <p class="muted">Нажми на любой портрет, чтобы прочитать историю.</p>
    <select id="faction" aria-label="Фракция"><option value="">Все фракции</option>${filters.map(f=>`<option${f===faction?' selected':''}>${f}</option>`).join('')}</select>
    <div class="gallery">${galleryItems()}</div></section>${hero()}
    <section class="panel explanation">
      ${maxed?`<h2>Коллекция открыта</h2><p>Все ${Roster.list.length} портретов твои. Император остаётся с тобой. Зачтено смен — ${live.done}.</p>`:`<h2>Следующий уровень</h2>
      <button class="nextForm" data-level="${level+1}">${art(level+1)}<span>${a.name}<small>Осталось пройти ${unitsLeft(live.need-live.progress)}</small></span>${icon('right')}</button>
      `}
      <div class="xpRow"><span>Опыт за смену</span><strong>${factor(level)}</strong><b>+${xpText(S.rank(level).gain)}</b></div>
      <p class="progressRule">${maxed?'Опыт продолжает расти после каждой зачтённой смены.':'За каждый уровень множитель растёт на 0,1. Добавь смену заранее, и опыт начислится после её окончания.'}</p>
      <div class="xpTotals"><span>Всего ${xpText(live.xp)}</span>${maxed?'':`<button type="button" class="text accent" data-level="${Roster.list.length}">До Императора · ${units(S.rank(Roster.list.length).start-live.done)}</button>`}</div>
    </section></div>`;
}
const unitsLeft=n=>n+' '+noun(n,['смену','смены','смен']);
function statsView(){
  const all=Object.keys(db.entries).filter(k=>mOf(k)===month).sort();
  const done=all.filter(d=>S.status(d,db.entries[d])==='done'), minutes=keys=>keys.reduce((sum,k)=>sum+S.duration(db.entries[k]),0);
  const nights=all.filter(k=>db.entries[k].type==='night').length;
  return `<div class="layout secondary"><section class="panel report">${monthBar()}
    ${income(true)}
    <p class="hint">План включает все смены месяца, в том числе пройденные. Ночную смену считаем по дате начала.</p>
    <div class="figures">${[['Смен по плану',all.length],['Пройдено',done.length],['Часов по плану',hours(minutes(all))],['Отработано',hours(minutes(done))]].map(([label,val])=>`<div><small>${label}</small><b>${val}</b></div>`).join('')}</div>
    <div class="line"><span>${icon('sun')} Дневные · ${all.length-nights}</span><span>${icon('moon')} Ночные · ${nights}</span></div>
    <h2>Все смены месяца</h2>${all.map(d=>`<button class="soon" data-day="${d}"><span class="miniIcon ${typeIcon(db.entries[d])}">${icon(typeIcon(db.entries[d]))}</span><span>${fmt(d)}<small>${done.includes(d)?(live.doneKeys.includes(d)?'Зачтена':'Без опыта'):live.active===d?'Идёт':'В планах'}</small></span><b>${money(db.entries[d].pay||0)}<small>${slot(db.entries[d])}</small></b>${icon('right')}</button>`).join('')||'<p class="muted">В этом месяце пока нет сохранённых смен.</p>'}
    </section>${hero()}<section class="panel explanation"><h2>За всё время</h2><p>Завершено смен — ${live.completed}</p><p>Для уровня зачтено — ${live.done}</p><p>Опыт героя — ${xpText(live.xp)}</p><p>Отработано — ${hours(live.minutes)}</p>${button('pattern','Настроить график','repeat','ghost')}</section></div>`
}

function render(){
  const pages={calendar:dashboard,evolution,stats:statsView};
  $('#nav').innerHTML=Object.entries(pageNames).map(([v,n])=>`<button data-go="${v}" ${view===v?'aria-current="page"':''}>${icon(v)}${n}</button>`).join('');
  main.innerHTML=pages[view]();
}
function repaint(){
  const previous=db.seen??0;
  const now=S.clock();
  live=S.stats(db.entries,now,db.plans,Roster.list.length);
  if(nowDay!==today()&&month===mOf(nowDay))month=mOf(today());
  nowDay=today();
  if(db.seen!==live.done){db.seen=live.done;save()}
  render();
  clearTimeout(timeHandle);
  let when=Date.parse(S.add(today(),1)+'T00:00:00');
  for(const k of [live.active,live.next])if(k){
    const t=S.times(k,db.entries[k]); when=Math.min(when,k===live.active?t.end:t.start);
  }
  if(live.pending!==null)when=Math.min(when,live.pending);
  timeHandle=setTimeout(tick,Math.max(100,when-now+30));
  if(live.done>previous){
    const earned=xpText(live.xp-S.experience(previous,Roster.list.length).xp);
    if(previous<S.rank(live.level).start)return `+${earned} · Уровень ${live.level} · ${Roster.get(live.level).name}`;
    if(!live.need)return `+${earned} · Всего ${units(live.done)}`;
    return `+${earned} · До уровня ${live.level+1} ещё ${units(live.need-live.progress)}`
  }
  return '';
}
function tick(){const message=repaint();if(message)notify(message)}
function go(to){if(view===to)return;view=to;faction='';render();window.scrollTo(0,0)}
main.addEventListener('change',e=>{
  if(e.target.id!=='faction')return;
  faction=e.target.value;
  $('.gallery').innerHTML=galleryItems();
});
function changeMonth(delta){
  if(delta===0)month=mOf(today());
  else {
    const d=iso(month+'-01');d.setMonth(d.getMonth()+delta);
    if(d.getFullYear()<1900||d.getFullYear()>2199)return;
    month=mOf(S.key(d));
  }
  render();
}
function dialog(title,content){
  modal.innerHTML=`<div class="sheet"><div class="line"><h2 id="modalName">${safe(title)}</h2>${button('close','Закрыть','close','icon')}</div>${content}</div>`;
  if(!modal.open)modal.showModal();modal.scrollTop=0;
}
function confirmBox(title,body,label,agree,cancel=()=>modal.close()){
  dialog(title,`<p>${safe(body)}</p><div class="actions"><button id="cancel" class="ghost">Отмена</button><button class="solid" id="confirm">${label}</button></div>`);
  $('#confirm').onclick=agree;$('#cancel').onclick=cancel;
}
function clash(entries){
  let prevEnd=0;
  for(const d of Object.keys(entries).sort()){
    const t=S.times(d,entries[d]);
    if(prevEnd>t.start)return d;
    prevEnd=t.end;
  }
}
function editor(date,repeat=false){
  const existing=repeat?null:db.entries[date], s=existing||db.model||defaultShift;
  const min='1900-01-01',max='2199-12-31', pattern=db.pattern||'2/2';
  dialog(repeat?'Настроить график':existing?'Изменить смену':'Добавить смену',`
    <form id="editForm">
    ${repeat?`<label>Шаблон<select id="cycle">${['2/2','5/2','1/3','3/3','4/2','2/1','1/1','2/2н'].map(v=>`<option value="${v}" ${pattern===v?'selected':''}>${v==='2/2н'?'День, ночь, два выходных':v==='1/3'?'Сутки через трое':v}</option>`).join('')}</select></label>`:''}
    <label>${repeat?'Первый рабочий день':'Дата начала'}<input type="date" id="first" min="${min}" max="${max}" required value="${date}"></label>
    <div id="types"><span class="label">Тип смены</span>
      <div class="choice"><button type="button" value="day">${icon('sun')}Дневная</button><button type="button" value="night">${icon('moon')}Ночная</button></div>
    </div>
    <div class="timePair"><label>Начало<input required id="start" type="time" value="${s.start}"></label>
    <label>Конец<input required id="end" type="time" value="${s.end}"></label></div>
    <div id="duration" class="hint"></div>
    <div class="payPair"><label><span id="payLabel">Оплата за смену, ₽</span><input type="text" inputmode="decimal" id="pay" maxlength="15" placeholder="0" value="${s.pay?String(s.pay/100).replace('.',','):''}"></label>
    ${repeat?`<label id="nightPayLabel" hidden>За ночь, ₽<input type="text" inputmode="decimal" id="nightPay" maxlength="15" placeholder="Как днём" value="${db.nightPay!=null?String(db.nightPay/100).replace('.',','):''}"></label>`:''}</div>
    ${repeat?`<label>Последний день графика<input required id="last" min="${min}" max="${max}" type="date" value="${S.add(date,364)}"></label><p class="hint" id="summary"></p>`:
    `<label>Заметка<input type="text" id="note" maxlength="180" placeholder="Например, подмена" value="${safe(s.note)}"></label>`}
    <p id="creditHint" class="hint"></p>
    <div role="alert" id="error" hidden></div>
    <button class="solid full" type="submit">${repeat?'Применить график':existing?'Сохранить изменения':'Сохранить смену'}</button>
    ${repeat?'':existing?button('remove','Удалить смену','trash','text danger full'):button('usePattern','Повторить по шаблону','repeat','text full')}
    </form>`);
  const form=$('#editForm'), v=id=>$('#'+id).value;
  const isMixed=()=>repeat&&v('cycle')==='2/2н';
  function error(text){const e=$('#error');e.textContent=text;e.hidden=!text}
  function data(){
    const start=v('start'),end=v('end'),d=v('first'), shift={start,end,type:shiftType(start,end),pay:parsePay(v('pay'))??0};
    const mixed=isMixed();
    if(!repeat){
      if(v('note').trim())shift.note=v('note').trim();
      return {d,shift,shifts:{[d]:shift}};
    }
    const last=v('last'),days=Math.round((Date.parse(last)-Date.parse(d))/86400000)+1;
    if(!d||!last||!start||!end||!(days>=1&&days<=1096))return {d,shift,invalid:true};
    const c=v('cycle'),[work,rest]=(mixed?'2/2':c).split('/').map(Number);
    const shifts=S.cycle(d,days,work,rest,shift);
    if(mixed)for(let i=1;i<days;i+=4)shifts[S.add(d,i)]={type:'night',start:end,end:start,pay:v('nightPay').trim()?parsePay(v('nightPay'))??0:shift.pay};
    return {d,last,c,shift,shifts};
  }
  function showInfo(){
    error('');
    const st=v('start'),end=v('end'),mix=isMixed();
    $('#types').hidden=mix;
    if(repeat){$('#payLabel').textContent=mix?'За день, ₽':'Оплата за смену, ₽';$('#nightPayLabel').hidden=!mix}
    if(!st||!end){$('#duration').textContent='';$('#creditHint').textContent='';return}
    const {d,shift,shifts,invalid}=data();
    const hint=$('#creditHint');
    hint.dataset.credit='';
    if(repeat)hint.textContent='Для опыта добавь смены заранее. Прошлые даты учитываются в часах и оплате.';
    else if(!d)hint.textContent='';
    else if(S.scheduled(d,shift,db.plans)){
      hint.textContent=S.status(d,shift)==='done'&&S.clock()>=db.plans[d][2]?'Смена зачтена. Оплату и заметку можно изменить.':'После окончания смена зачтётся автоматически.';
    }else if(S.times(d,shift).start<=S.clock()){
      hint.dataset.credit='none';
      if(existing&&S.scheduled(date,existing,db.plans)&&S.times(date,existing).start<=S.clock()){
        hint.textContent='Если изменить время этой смены, она перестанет учитываться в уровне. Часы и оплата сохранятся.';
      }else hint.textContent=S.status(d,shift)==='done'?'Только для учёта часов и оплаты. Задним числом опыт не начисляется.':'Смена уже началась. Часы и оплата попадут в статистику, опыт не начислится.';
    }else hint.textContent='После окончания смена зачтётся автоматически.';
    document.querySelectorAll('.choice button').forEach(b=>b.setAttribute('aria-pressed',String(b.value===shift.type)));
    $('#duration').textContent=mix?'День '+st+' – '+end+' · Ночь '+end+' – '+st:hours(S.duration(shift))+(end<=st?' · Окончание на следующий день':'');
    if(repeat)$('#summary').textContent=invalid?'Выбери период до трёх лет.':units(Object.keys(shifts).length)+' по графику. Начало цикла — '+fmt(d)+'.';
  }
  const setTime=(st,end)=>{$('#start').value=st;$('#end').value=end;showInfo()};
  document.querySelectorAll('.choice button').forEach(b=>b.onclick=()=>b.value==='night'?setTime('21:00','09:00'):setTime('09:00','21:00'));
  if(repeat){
    $('#cycle').onchange=()=>{
      if(v('cycle')==='1/3')setTime('09:00','09:00');
      else if(v('cycle')==='5/2')setTime('09:00','18:00');
      else setTime('09:00','21:00');
    };
    $('#first').onchange=()=>{if(v('first'))$('#last').value=S.add(v('first'),364);showInfo()};
  } else if(existing){
    modal.querySelector('[data-action="remove"]').onclick=()=>{
      const entries={...db.entries};delete entries[date];
      update({...db,entries},'Смена удалена');
    };
  } else {
    modal.querySelector('[data-action="usePattern"]').onclick=()=>{
      const {d,shift}=data();editor(d||date,true);
      if(shift.start&&shift.end){$('#pay').value=shift.pay?String(shift.pay/100).replace('.',','):'';$('#start').value=shift.start;$('#end').value=shift.end;$('#editForm').dispatchEvent(new Event('input'))}
    }
  }
  form.oninput=showInfo;showInfo();
  form.onsubmit=e=>{
    e.preventDefault();
    const {d,last,c,shift,shifts,invalid}=data();
    if(parsePay(v('pay'))===null||(isMixed()&&parsePay(v('nightPay'))===null))return error('Введи сумму от 0 до 999 999 999,99 ₽. Допускаются две цифры после запятой.');
    if(invalid)return error('Дата окончания должна быть не раньше начала. Максимальный период — три года.');
    if(isMixed()&&shift.start>=shift.end)return error('Укажи время дневной смены. Ночную рассчитаем автоматически.');
    const entries={...db.entries};
    if(existing)delete entries[date];
    let removed=0;
    for(const k in entries)if(k>=d&&k<=(last||d)){delete entries[k];removed++}
    Object.assign(entries,shifts);
    const conflict=clash(entries);
    if(conflict)return error('Есть пересечение смен на '+fmt(conflict)+'. Проверь начало и конец.');
    const next={...db,entries};
    if(repeat){next.pattern=c;next.model=shift;next.nightPay=isMixed()&&v('nightPay').trim()?parsePay(v('nightPay')):null}
    else if(!existing)next.model={start:shift.start,end:shift.end,type:shift.type,pay:shift.pay};
    const apply=()=>update(next,repeat?'График сохранён · '+units(Object.keys(shifts).length):'Смена сохранена',d);
    if(removed){
      const alert='В этом периоде уже есть '+units(removed)+'. Они будут заменены вместе с заметками. Прогресс пересчитается.';
      const note=$('#error');
      note.hidden=false;note.innerHTML=`<p>${alert}</p><button type="button" class="ghost full">Заменить</button>`;
      note.querySelector('button').onclick=apply;note.scrollIntoView({block:'nearest'});
      return;
    }
    apply()
  };
}
let readingOrder=[];
function infoLevel(level,useFilter=false,keepOrder=false){
  if(!keepOrder){
    if(useFilter)readingOrder=collectionLevels();
    else readingOrder=Array.from({length:Roster.list.length},(_,i)=>i+1);
  }
  biographyLevel=level;
  const f=Roster.get(level),n=S.rank(level).start;
  const position=readingOrder.indexOf(level);
  const progress=level===live.level?live.progress:0;
  const power=(level*100+Math.floor(100*progress/S.rank(level).need)).toLocaleString('ru-RU');
  const unlock=level===Roster.list.length&&level===live.level?'Высший уровень':level===live.level?'Твой текущий облик':level===1?'Стартовый облик':level<live.level?'Открыто за '+unitsLeft(n):'До открытия осталось пройти '+unitsLeft(n-live.done);
  dialog('Уровень '+level,`<article class="profile" aria-live="polite">
    <div class="portrait">
      <button type="button" class="icon" data-action="backForm" aria-label="Предыдущий портрет" ${position===0?'disabled':''}>${icon('left')}</button>
      ${art(level,progress)}
      <button type="button" class="icon" data-action="nextForm" aria-label="Следующий портрет" ${position===readingOrder.length-1?'disabled':''}>${icon('right')}</button>
    </div>
    <h2 class="center">${f.name}</h2><p class="center meta">${f.group} · Мощь ${power}</p>
    <div class="portraitXp">Опыт за смену <b>${factor(level)} · +${xpText(S.rank(level).gain)}</b></div>
    <p class="lore">${safe(f.lore)}</p>
    <div class="fact">${icon(level<=live.level?'done':'lock')}<span>${unlock}</span></div>
    ${view!=='evolution'?`<button type="button" class="text accent full" data-action="gallery">Открыть галерею</button>`:''}
    </article>`);
}
function adjacent(step){
  const level=readingOrder[readingOrder.indexOf(biographyLevel)+step];
  if(level)infoLevel(level,false,true);
}
modal.addEventListener('keydown',e=>{
  if(!modal.querySelector('.profile'))return;
  if(e.key==='ArrowRight')adjacent(1);
  if(e.key==='ArrowLeft')adjacent(-1);
});
let portraitTouch;
modal.addEventListener('touchstart',e=>{
  portraitTouch=e.target.closest('.profile')&&e.touches[0];
},{passive:true});
modal.addEventListener('touchend',e=>{
  if(!portraitTouch)return;
  const x=e.changedTouches[0].clientX-portraitTouch.clientX, y=e.changedTouches[0].clientY-portraitTouch.clientY;
  if(Math.abs(x)>62&&Math.abs(x)>2*Math.abs(y))adjacent(x<0?1:-1);
  portraitTouch=null;
},{passive:true});
function settings(){
  const native=!!window.AndroidBackup;
  dialog('Настройки',`<p>График хранится на этом устройстве. Добавь смену до начала, и она зачтётся автоматически после окончания. Если добавить смену задним числом или поменять её время после начала, она войдёт только в расчёт часов и заработка.</p>
    ${button('pattern','Настроить график','repeat','ghost full')}
    <h3>Резервная копия</h3>
    <p>Копия переносит смены, оплату и заметки. Зачёт прошедших смен хранится на этом устройстве. Внешний файл не может добавить опыт.</p>
    ${button('export','Сохранить копию','download','ghost full')}
    ${button('import','Загрузить копию','upload','ghost full')}
    ${!native?`<a class="get-apk ghost full" href="Smena.apk" download="Grafik-smen-40K.apk">${icon('download')}Скачать APK для Android</a>`:''}
    ${!native&&!matchMedia('(display-mode: standalone)').matches?
     (installEvent?button('install','Установить приложение','plus','solid full'):'<p class="hint">В Chrome на Android открой меню ⋮ и выбери «Добавить на главный экран».</p>'):''}
    <p class="hint">Фанатская галерея Warhammer 40,000. Порядок героев и очки мощи придуманы для календаря.</p>
    <p class="hint">График смен 40K · 1.3 · Множитель опыта</p>`);
}
function download(){
  const data=JSON.stringify({app:'smena',version:1,entries:db.entries});
  if(window.AndroidBackup){window.AndroidBackup.save(data);return;}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));a.download='smena-'+today()+'.json';
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
$('#restore').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''; if(!file)return;
  try{
    if(file.size>8*1024*1024)throw Error();
    const raw=JSON.parse(await file.text());
    if(raw.app!=='smena'||raw.version!==1||!S.valid(raw.entries)||clash(raw.entries)||Object.keys(raw.entries).some(k=>k<'1900-01-01'||k>'2199-12-31'||(raw.entries[k].note||'').length>180))throw Error();
    confirmBox('Загрузить график?',`В копии ${units(Object.keys(raw.entries).length)}. Копия заменит текущий график. Из прошлых смен в прогрессе останутся только совпавшие по дате и времени с запланированными здесь.`,'Загрузить',
      ()=>update({entries:raw.entries},'Копия загружена',today()),settings);
  }catch{dialog('Не удалось загрузить',`<p>Выбери файл JSON из этого приложения. Проверь даты и время смен.</p>${button('import','Выбрать другой файл','upload','solid full')}`)}
};
const actions={
  backForm:()=>adjacent(-1),nextForm:()=>adjacent(1),gallery:()=>{modal.close();go('evolution')},
  prev:()=>changeMonth(-1),next:()=>changeMonth(1),today:()=>changeMonth(0),add:()=>{
    let day=mOf(today())===month?today():month+'-01';
    while(db.entries[day])day=S.add(day,1);
    editor(day);
  },
  close:()=>modal.close(),settings,pattern:()=>editor(month===mOf(today())?today():month+'-01',true),
  export:download,import:()=>$('#restore').click(),install:async()=>{if(installEvent){modal.close();await installEvent.prompt();installEvent=null}},
  undo:()=>{if(!undo)return;db=undo;undo=null;save();repaint();notify('Изменение отменено')}
};
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b)return;
  const {action,go:target,day,level}=b.dataset;
  if(action&&actions[action])actions[action]();
  else if(target)go(target);
  else if(day)editor(day);
  else if(level)infoLevel(Number(level),b.classList.contains('species'));
});
modal.addEventListener('click',e=>{if(e.target===modal)modal.close()});
let touch;
main.addEventListener('touchstart',e=>{touch=e.target.closest('.grid')&&e.touches[0]},{passive:true});
main.addEventListener('touchend',e=>{
  if(!touch)return;const x=e.changedTouches[0].clientX-touch.clientX, y=e.changedTouches[0].clientY-touch.clientY;
  if(Math.abs(x)>62&&Math.abs(x)>2*Math.abs(y))changeMonth(x<0?1:-1);touch=null;
},{passive:true});
window.returnToCalendar=()=>{
  if(view==='calendar')return false;
  go('calendar');return true;
};
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e});
window.addEventListener('storage',e=>{
  if(e.key===key){db=localSchedule();undo=null;flash.hidden=true;modal.close();tick()}
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
window.addEventListener('pageshow',tick);
$('.gear').innerHTML=icon('settings');
$('.add').innerHTML=icon('plus')+'<span class="wide">Добавить смену</span><span class="narrow">Смена</span>';
tick();
if('serviceWorker' in navigator&&location.protocol!=='file:'&&!window.AndroidBackup)navigator.serviceWorker.register('./sw.js?v=130').catch(()=>{});
