'use strict';
const $=id=>document.getElementById(id), modal=$('modal'), weekdays='일월화수목금토';
const pad=n=>String(n).padStart(2,'0');
const key=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const date=s=>new Date(s+'T12:00:00');
function plus(s,n){const d=date(s);d.setDate(d.getDate()+n);return key(d)}
const diff=(a,b)=>Math.round((date(b)-date(a))/86400000);
const monthOf=s=>s.slice(0,7)+'-01';
let today=key(new Date()), month=monthOf(today);
let state=JSON.parse(localStorage.getItem('haru-v1')||'{"first":0,"items":[]}');
const colors=[
 ['Aqua Splash','#85CED1'],
 ['Striking Purple','#944E87'],
 ['Vibrant Orange','#FF7420'],
 ['Fruit Dove','#CF5C78'],
 ['Amphibious','#40806C'],
 ['Racing Red','#BD162C'],
 ['Diode Blue','#0045B0']
];
// Keep stored color IDs stable when changing display order.
const paletteOrder=[0,4,6,1,3,5,2];
const roles=['theme','must','want','short'];
const labels=['캘린더','해야 하는 일','하고 싶은 일','단기 일정'];
function normalizePalette(){
 const v=state.palette||{};
 if(!state.paletteVersion&&v.theme===4&&v.must===1&&v.want===0){
  v.theme=0;v.must=3
 }
 state.paletteVersion=2;
 state.palette=Object.fromEntries(roles.map((role,i)=>[role,Number.isInteger(v[role])&&colors[v[role]]?v[role]:[0,3,0,2][i]]));
 if(state.palette.must===state.palette.want)state.palette.want=(state.palette.must+1)%colors.length
}
function selectColor(role,index){
 const other=role==='must'?'want':'must';
 if((role==='must'||role==='want')&&state.palette[other]===index)state.palette[other]=state.palette[role];
 state.palette[role]=index;save()
}
function drawPalette(){
 normalizePalette();
 const palette=$('palette');
 palette.replaceChildren();
 roles.forEach((role,n)=>{
  const row=document.createElement('div'),label=document.createElement('span');
  row.className='colorOptions';row.setAttribute('role','group');
  row.setAttribute('aria-label',labels[n]);label.textContent=labels[n];row.append(label);
  for(const i of paletteOrder){
   const [name,hex]=colors[i],option=document.createElement('button');
   option.id='pick-'+role+'-'+i;
   option.style.setProperty('--chip',hex);
   option.setAttribute('aria-label',labels[n]+' · '+name);
   option.setAttribute('aria-pressed',state.palette[role]===i);
   option.onclick=()=>{selectColor(role,i);$(option.id).focus()};
   row.append(option)
  }
  palette.append(row)
 });
 for(const role of roles)document.body.style.setProperty('--'+role,colors[state.palette[role]][1]);
 document.body.style.setProperty('--blue',['#28696c','#824176','#a4470b','#a73456','#316955','#ac1328','#0045B0'][state.palette.theme])
}
function save(target){
 try{localStorage.setItem('haru-v1',JSON.stringify(state))}
 catch{alert('브라우저 저장 공간을 사용할 수 없어 새로고침하면 변경 내용이 사라집니다.')}
 render(target)
}
const escapeText=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function duration(m){
 m=Math.ceil(m-1e-8);
 return [m>=60?Math.floor(m/60)+'시간':'',m%60?m%60+'분':''].filter(Boolean).join(' ')||'0분'
}
const total=t=>t.minutes*(100+t.buffer)/100;
function plan(t,p=t.progress){
 const left=total(t)*(100-p)/100;
 if(!t.end)return left?"남은 시간 "+duration(left):"완료";
 const days=diff(today>t.start?today:t.start,t.end)+1;
 return !left?'완료':days<=0?'기한 지남 · 남은 시간 '+duration(left):'하루에 '+duration(left/days)
}
function compare(a,b){
 if(a.repeat!==b.repeat)return a.repeat?1:-1;
 if(a.repeat)return a.time.localeCompare(b.time);
 return Number(a.progress===100)-Number(b.progress===100)||Number(!a.end)-Number(!b.end)||(a.end||'').localeCompare(b.end||'')||Number(b.must)-Number(a.must)||(a.time||"").localeCompare(b.time||"")
}
const calendar=$('calendar'), radius=16;
let weeks=[],sorted=[],centerDay=today;
function weekStart(s){return plus(s,-((date(s).getDay()-state.first+7)%7))}
function updateMonth(s){
 centerDay=s;
 month=monthOf(s);
 const label=month.slice(0,4)+'년 '+Number(month.slice(5,7))+'월';
 if($('month').textContent!==label)$('month').textContent=label
}
function viewCenter(){
 const header=calendar.children[0].offsetHeight;
 return header+(calendar.clientHeight-header)/2
}
function anchor(){
 if(!weeks.length||!calendar.clientHeight)return null;
 const y=calendar.scrollTop+viewCenter();
 const row=weeks.find(el=>el.offsetTop+el.offsetHeight>y)||weeks[weeks.length-1];
 return {day:row.middle,offset:y-row.offsetTop,index:weeks.indexOf(row)}
}
function buildWeeks(target,offset,alignTop=false){
 const first=weekStart(target);
 const old=weeks;
 weeks=[];
 for(let i=-radius;i<=radius;i++){
  const start=plus(first,7*i);
  const row=createWeek(start);
  row.middle=plus(start,3);
  weeks.push(row)
 }
 // Keep weekday headers in place while replacing the buffered weeks.
 for(const row of old)row.remove();
 for(const row of weeks)calendar.append(row);
 const row=weeks[radius];
 if(calendar.clientHeight){
  const within=offset===undefined?row.offsetHeight/2:Math.min(offset,row.offsetHeight-1);
  calendar.scrollTop=alignTop
   ?row.offsetTop-calendar.children[0].offsetHeight
   :row.offsetTop+within-viewCenter()
 }
 updateMonth(anchor()?.day||row.middle)
}
function followScroll(){
 const current=anchor();
 if(!current)return;
 updateMonth(current.day);
 if(current.index<6||current.index>=weeks.length-6)buildWeeks(current.day,current.offset)
}
calendar.onscroll=followScroll;
window.addEventListener('resize',followScroll);
function render(target){
 const previous=anchor();
 drawPalette();
 const root=calendar;root.replaceChildren();weeks=[];
 ['sun','mon'].forEach((id,i)=>{
  $(id).classList.toggle('active',i===state.first);$(id).setAttribute('aria-pressed',i===state.first)
 });
 sorted=[...state.items].sort(compare);
 const loose=sorted.filter(t=>!t.repeat&&!t.end);
 $('undated').hidden=!loose.length;$('loose').replaceChildren();
 for(const t of loose){
  const btn=document.createElement('button');
  btn.className='event band want'+(t.progress===100?' done':'');
  btn.innerHTML='<div>'+escapeText(t.name)+'<span>'+plan(t)+' · '+t.progress+'%</span></div>';
  btn.onclick=()=>detail(t);$('loose').append(btn)
 }
 for(let i=0;i<7;i++){
  const day=(i+state.first)%7,head=document.createElement('div');
  head.className='weekday '+(day===0?'sun':day===6?'sat':'');
  head.textContent=weekdays[day];root.append(head)
 }
 buildWeeks(target||previous?.day||centerDay,target?undefined:previous?.offset)
}
function createWeek(first){
  const last=plus(first,6);
  const week=document.createElement('section');week.className='week';
  const tasks=sorted.filter(t=>!t.repeat&&!t.short&&t.end&&t.start<=last&&t.end>=first);
  function place(el,col,end,row){
   el.style.gridColumn=col+' / '+end;el.style.gridRow=String(row);week.append(el)
  }
  for(let j=0;j<7;j++){
   const s=plus(first,j),day=date(s).getDay(),cell=document.createElement('div');
   cell.className='day '+(day===0?'sun':day===6?'sat':'');
   if(date(s).getMonth()%2)cell.classList.add('alternate');
   const startsMonth=s.endsWith('-01');
   if(startsMonth)cell.classList.add('monthStart');
   if(s<today)cell.classList.add('past');
   if(s===today)cell.classList.add('current');
   cell.innerHTML='<button aria-label="'+s+' 일정 추가" class="date"'+(s===today?' aria-current="date"':'')+'>'+(startsMonth?Number(s.slice(5,7))+'월 1일':Number(s.slice(-2)))+'</button>'+(s===today?'<span class="now">오늘</span>':'');
   cell.onclick=()=>editor(s);
   place(cell,j+1,j+2,'1 / -1');
   const list=document.createElement('div');list.className='routines';
   const timed=sorted.filter(t=>t.repeat?s>=t.start&&(!t.end||s<=t.end)&&t.days.includes(day):t.short&&s===t.start);
   timed.sort((a,b)=>a.time.localeCompare(b.time)||a.until.localeCompare(b.until));
   for(const t of timed){
    const btn=document.createElement('button');
    btn.className=t.repeat?'event repeat':'event shortEvent';
    btn.innerHTML='<b>'+escapeText(t.name)+'</b><span>'+escapeText(t.time)+' – '+escapeText(t.until)+'</span>';
    btn.onclick=()=>detail(t);list.append(btn)
   }
   place(list,j+1,j+2,tasks.length+2)
  }
  week.style.gridTemplateRows='var(--date-height) '+(tasks.length?'repeat('+tasks.length+',max-content) ':'')+'minmax(max-content,1fr)';
  tasks.forEach((t,n)=>{
   const col=Math.max(0,diff(first,t.start))+1,end=Math.min(6,diff(first,t.end))+2;
   const btn=document.createElement('button');
   btn.className='event band'+(t.must?' must':' want')+(t.progress===100?' done':'')+(t.start<first?' continued':'')+(t.end>last?' extends':'');
   btn.innerHTML='<div>'+escapeText(t.name)+'<span>'+plan(t)+' · '+t.progress+'%</span></div><strong>'+Number(t.end.slice(5,7))+'/'+Number(t.end.slice(8))+' 마감'+(t.end>last?' →':'')+'</strong>';
   btn.onclick=()=>detail(t);place(btn,col,end,n+2)
  })
  return week
}
function show(title,html){
 modal.innerHTML='<div class="row"><h2 id="heading">'+title+'</h2><button class="plain" id="close" aria-label="닫기">×</button></div>'+html;
 modal.setAttribute('aria-labelledby','heading');
 $('close').onclick=()=>modal.close();
 if(!modal.open)modal.showModal();
 modal.scrollTop=0
}
function clockValue(pm,h,m){return pad(h%12+(pm?12:0))+':'+pad(m)}
function timeFields(id,label){
 return `<div class="field">${label} 시간</div>
 <div class="estimate scheduleClock">
  <div class="meridiem" role="radiogroup" aria-label="${label} 오전·오후">
   <label><input type="radio" name="${id}Period" id="${id}AM">오전</label>
   <label><input type="radio" name="${id}Period" id="${id}PM">오후</label>
  </div>
  <label><input aria-label="${label} 시" type="number" inputmode="numeric" id="${id}Hour" min="1" max="12" step="1" required>시</label>
  <label><input aria-label="${label} 분" type="number" inputmode="numeric" id="${id}Minute" min="0" max="50" step="10" required>분</label>
 </div>`
}
function timeValue(id){
 return clockValue($(id+'PM').checked,+$(id+'Hour').value,+$(id+'Minute').value)
}
function initTime(id,value){
 const [h,m]=value.split(':').map(Number);
 const hour=$(id+'Hour'),minute=$(id+'Minute'),am=$(id+'AM'),pm=$(id+'PM');
 hour.value=h%12||12;minute.value=m;
 am.checked=h<12;pm.checked=h>=12;
 // Preserve a legacy minute value until the field is edited.
 if(m%10){minute.step='1';minute.max='59'}
 function commit(){
  const n=Number(minute.value);
  if(minute.value===''||!Number.isFinite(n)||n<0||n>59)return;
  const rounded=Math.round(n/10)*10;
  if(rounded===60){
   const current=Number(hour.value);
   if(!Number.isInteger(current)||current<1||current>12)return;
   if(current===11){const wasPM=pm.checked;pm.checked=!wasPM;am.checked=wasPM}
   hour.value=current%12+1
  }
  minute.step='10';minute.max='50';minute.value=rounded%60
 }
 minute.onchange=commit;
 minute.onkeydown=e=>{if(e.key==='Enter')commit()}
}
function editor(s,t){
 show(t?'일정 수정':'일정 추가',`
 <form id="form">
 <div class="tabs" ${t?'hidden':''}><button type="button" id="once">중요 일정</button><button type="button" id="weekly">반복 일정</button></div>
 <label>일정 이름<input id="name" required maxlength="80" placeholder="예) 발표 자료 준비"></label>
 <div id="single">
 <div class="field">일의 성격</div>
 <div class="choices" role="radiogroup" aria-label="일의 성격"><label><input type="radio" name="kind" id="must">해야 하는 일</label><label><input type="radio" name="kind" id="want">하고 싶은 일</label></div>
 <div id="termOptions"><div class="field">일정 기간</div>
 <div class="choices term" role="radiogroup" aria-label="일정 기간"><label><input type="radio" name="term" id="longTerm" checked>장기</label><label><input type="radio" name="term" id="shortTerm">단기</label></div></div>
 <div id="shortFields" hidden>
 <div class="dateLine"><label for="eventDate">시행일</label></div>
 <input type="date" id="eventDate" min="1000-01-01" max="9999-12-31" required>
 ${timeFields('eventTime','시작')}
 ${timeFields('eventUntil','종료')}
 </div>
 <div id="longFields">
 <div class="dateLine"><label for="deadline">마감일</label><label class="openEnd" id="noDateLabel" hidden><input type="checkbox" id="noDate">마감일 없음</label></div>
 <input type="date" id="deadline" required max="9999-12-31">
 <div class="field">예상 소요 시간</div>
 <div class="durationInputs estimate"><label><input inputmode="numeric" aria-label="시간" id="hours" type="number" min="0" max="99999" required>시간</label>
 <label><input inputmode="numeric" aria-label="분" id="mins" type="number" min="0" max="50" step="10" required>분</label></div>
 <label class="buffer" for="buffer">여유 시간 <small>내가 예상한 소요시간에 추가할 여유분</small></label>
 <div class="durationInputs estimate"><label><input inputmode="numeric" aria-label="여유 시간 비율" id="buffer" type="number" min="0" max="1000" step="10" required>%</label></div>
 <div id="preview" class="note"></div>
 </div>
 </div>
 <div id="recurring"><div class="datePair">
 <label for="start">시작일</label>
 <div class="dateLine"><label for="repeatEnd">종료일</label><label class="openEnd"><input type="checkbox" id="noEnd">종료일 없음</label></div>
 <input type="date" id="start" required min="1000-01-01" max="9998-12-31">
 <input type="date" id="repeatEnd" required max="9999-12-31"></div>
 <div class="field">매주 반복할 요일</div><div class="days">${Array.from({length:7},(_,i)=>{
 const n=(i+state.first)%7;return '<label>'+weekdays[n]+'<input type="checkbox" value="'+n+'"></label>'
 }).join('')}</div>
 ${timeFields('time','시작')}
 ${timeFields('until','종료')}
 </div>
 <label>메모 (선택)<textarea rows="2" id="memo" maxlength="2000"></textarea></label>
 <div class="actions"><button class="primary">${t?'변경 저장':'일정 추가'}</button></div>
 </form>`);
 const inputs=[...modal.querySelectorAll('.days [type=checkbox]')];
 const values={name:t?.name||'',start:s,eventDate:t?.end||s,deadline:t?.short&&s<today?today:t?.end||(s<today?today:s),hours:Math.floor((t?.minutes??60)/60),mins:(t?.minutes??0)%60,buffer:t?.buffer??20,memo:t?.memo||''};
 for(const [id,v] of Object.entries(values))$(id).value=v;
 inputs.forEach(el=>el.checked=(t?.days||[date(s).getDay()]).includes(+el.value));
 $('deadline').min=t?.end&&t.end<today?t.start:today;
 function roundEstimate(id){
  const field=$(id),value=Number(field.value);
  if(field.value===''||!Number.isFinite(value)||value<0||value>(id==='mins'?60:1000))return;
  const rounded=Math.round(value/10)*10;
  if(id==='mins'&&rounded===60){
   $('hours').value=Number($('hours').value)+1;
   field.value=0
  }else field.value=rounded
 }
 for(const id of ['mins','buffer']){
  roundEstimate(id);
  const commit=()=>{roundEstimate(id);preview()};
  $(id).onchange=commit;
  $(id).onkeydown=e=>{if(e.key==='Enter')commit()}
 }
 $('noEnd').checked=!t?.repeat||!t.end;
 let endEdited=!!(t?.repeat&&t.end);
 $('repeatEnd').value=endEdited?t.end:s;
 $('repeatEnd').oninput=()=>{endEdited=true};
 for(const id of ['eventTime','time'])initTime(id,t?.time||'09:00');
 for(const id of ['eventUntil','until'])initTime(id,t?.until||'10:00');
 $(t?.must===false?'want':'must').checked=true;
 $('noDate').checked=t?.end===null;
 $('shortTerm').checked=!!t?.short;
 $('longTerm').checked=!t?.short;
 let repeat;
 function read(){
  const base={name:$('name').value.trim(),start:$('start').value,memo:$('memo').value,repeat};
  if(repeat)return {...base,end:$('noEnd').checked?null:$('repeatEnd').value,days:inputs.filter(x=>x.checked).map(x=>+x.value),time:timeValue('time'),until:timeValue('until')};
  if($('must').checked&&$('shortTerm').checked){
   const day=$('eventDate').value;
   return {...base,short:true,start:day,end:day,must:$('must').checked,time:timeValue('eventTime'),until:timeValue('eventUntil')}
  }
  return {...base,start:t&&!t.short?t.start:today,must:$('must').checked,end:$('deadline').disabled?null:$('deadline').value,minutes:60*$('hours').value+(+$('mins').value),buffer:+$('buffer').value,progress:t?.progress??0}
 }
 function preview(){
  const want=!$('must').checked;
  const short=!want&&$('shortTerm').checked;
  $('form').setAttribute('data-schedule',repeat?'repeat':want?'want':short?'short':'must');
  if(repeat){
   $('repeatEnd').disabled=$('noEnd').checked;
   $('repeatEnd').min=$('start').value;
   if(!endEdited&&$('start').value)$('repeatEnd').value=$('start').value;
   return
  }
  $('termOptions').hidden=want;
  for(const [id,hide] of [['longFields',short],['shortFields',!short]]){
   $(id).hidden=hide;
   $(id).querySelectorAll('input').forEach(el=>el.disabled=hide)
  }
  if(short)return;
  $('noDateLabel').hidden=!want;
  $('deadline').disabled=want&&$('noDate').checked;
  if($('deadline').disabled){
   $('preview').textContent='마감일 없음 · 총 '+duration(total(read()));return
  }
  if(!$('deadline').value){$('preview').textContent='마감일을 선택하세요.';return}
  const a=read();
  $('preview').textContent='남은 기간 '+Math.max(0,diff(today,a.end)+1)+'일'+' · 총 '+duration(total(a))+'\n'+plan(a)
 }
 function mode(r){
  repeat=r;
  for(const [id,hide] of [['single',r],['recurring',!r]]){
   $(id).hidden=hide;$(id).querySelectorAll('input,select').forEach(el=>el.disabled=hide)
  }
  for(const [id,active] of [['weekly',r],['once',!r]]){
   $(id).classList.toggle('primary',active);$(id).setAttribute('aria-pressed',active)
  }
  preview()
 }
 $('weekly').onclick=()=>mode(true);$('once').onclick=()=>mode(false);mode(t?.repeat??false);
 $('form').oninput=preview;
 $('form').onsubmit=e=>{
  e.preventDefault();const a=read();
  if(!a.name)return alert('일정 이름을 입력해 주세요.');
  if(t?.short&&!t.must&&!a.short&&!confirm('기존 단기 일정이 장기로 변경되어 시작·종료 시간이 사라집니다. 변경할까요?'))return;
  if(repeat&&(!a.days.length||a.time>=a.until))return alert('요일을 선택하고 종료 시간을 시작 시간보다 늦게 설정해 주세요.');
  if(a.short&&a.time>=a.until)return alert('종료 시간은 시작 시간보다 늦게 설정해 주세요.');
  if(!repeat&&!a.short&&!a.minutes)return alert('예상 소요 시간을 입력해 주세요.');
  const target=repeat?plus(a.start,Math.min(...a.days.map(n=>(n-date(a.start).getDay()+7)%7))):a.end;
  if(repeat&&a.end&&a.end<target)return alert('시작일과 종료일 사이에 선택한 요일이 없어요. 날짜나 요일을 변경해 주세요.');
  if(t)state.items[state.items.indexOf(t)]=a;else state.items.push(a);
  modal.close();save(!t||s!==a.start?target:undefined)
 }
 $('name').focus()
}
function detail(t){
 const hasProgress=!t.repeat&&!t.short;
 show(t.repeat?'반복 일정':t.short?'단기 일정':'진행도 확인',`
 <h3>${escapeText(t.name)}</h3>
 <div>${t.short?'<b>'+t.start+' · '+t.time+' – '+t.until+'</b><br>'+(t.must?'해야 하는 일':'하고 싶은 일'):t.repeat?t.start+' ~ '+(t.end||'종료일 없음')+'<br>매주 '+t.days.map(n=>weekdays[n]).join(' · ')+'<br>'+t.time+' – '+t.until:(t.end?t.start+' ~ <b>'+t.end+' 마감</b>':'<b>마감일 없음</b>')+'<br>'+(t.must?'해야 하는 일':'하고 싶은 일')+' · '+duration(t.minutes)+' + '+t.buffer+'%'}</div>
 ${t.memo?'<p class="note">'+escapeText(t.memo)+'</p>':''}
 ${!hasProgress?'':'<label>진행도 <output id="percent"></output><input id="progress" type="range" min="0" max="100" step="10" value="'+t.progress+'"></label><div id="estimate" class="note"></div>'}
 <div class="actions"><button id="remove" class="danger">삭제</button><button id="edit">수정</button>${!hasProgress?'':'<button id="update" class="primary">진행도 저장</button>'}</div>`);
 $('remove').onclick=()=>{if(confirm(t.repeat?'모든 반복 일정을 삭제할까요?':'이 일정을 삭제할까요?')){state.items.splice(state.items.indexOf(t),1);modal.close();save()}};
 $('edit').onclick=()=>editor(t.start,t);
 if(hasProgress){
  const change=()=>{const p=+$('progress').value;$('percent').textContent=p+'%';$('progress').style.setProperty('--p',p+'%');$('estimate').textContent='총 '+duration(total(t))+' · '+plan(t,p)};
  $('progress').oninput=change;change();
  $('update').onclick=()=>{t.progress=+$('progress').value;modal.close();save()}
 }
}
$('guide').onclick=()=>show('하루계획 사용설명서',`
 <div class="guideBody">
 <p class="guideIntro">‘오늘’을 눌러 이번 주를 맨 위에 놓고 <b>오늘 할 일 하나</b>부터 골라 보세요.</p>
 <ol>
 <li><b>반복 일정 추가하기</b>
 <p>매주 하는 일은 요일과 시작일을 정해요. 끝나는 날이 정해지지 않았다면 ‘종료일 없음’을 선택하세요.</p></li>
 <li><b>여러 날에 걸친 일 계획하기</b>
 <p>과제는 ‘해야 하는 일’에서 ‘장기’를 고르고 마감일과 예상 시간을 적어요. ‘하고 싶은 일’은 ‘마감일 없음’도 선택할 수 있어요.</p></li>
 <li><b>약속 시간 정하기</b>
 <p>‘해야 하는 일’에서 ‘단기’를 고르고 시행일과 시간을 입력하세요. 분은 10분 단위로 반올림돼요. 단기 일정은 반복 일정과 함께 시간순으로 보여요.</p></li>
 <li><b>여유 시간 두기</b>
 <p>금방 끝날 것 같아도 준비에 시간이 들 수 있어요. 장기 일정에 기본 여유 20%를 더하면 예상한 50분이 60분이 돼요.</p></li>
 <li><b>집중 타이머 고르기</b>
 <p>웹에서 다른 앱을 쓸 때는 수동 측정을 선택하고 직접 멈춰 주세요. 자동 감지는 10초간 입력이 없으면 멈추고 다시 입력하면 이어져요. 독서할 때는 입력 없이도 작동하는 뽀모도로로 25분 집중하고 5분 쉬어 보세요.</p></li>
 <li><b>진행도 저장하기</b>
 <p>장기 일정 막대에서 진행도를 저장하면 남은 작업 시간을 마감일까지 자동으로 나눠요. 하루 분량과 달력의 빈 시간을 비교해 보세요.</p></li>
 </ol>
 </div>`);
$('add').onclick=()=>editor(month===monthOf(today)?today:centerDay);
$('prev').onclick=()=>buildWeeks(plus(monthOf(plus(month,-1)),14));
$('next').onclick=()=>buildWeeks(plus(monthOf(plus(month,31)),14));
$('today').onclick=()=>buildWeeks(today,undefined,true);
$('sun').onclick=()=>{state.first=0;save()};
$('mon').onclick=()=>{state.first=1;save()};
render();

const fileKey=window.location?.protocol==='file:'&&window.haruSession;
const desktop=!!(window.desktopMode||fileKey);
const activityURL=fileKey?'http://127.0.0.1:17836/activity':'/activity';
const manualKey='haru-manual-v1';
let snapshot;
if(!desktop)try{snapshot=JSON.parse(window.sessionStorage.getItem(manualKey))}catch{}
let manual=!!snapshot && Number.isFinite(snapshot.elapsed)&&snapshot.elapsed>=0&&Number.isFinite(snapshot.at);
let local=createTracker(Date.now(),manual?Infinity:10000);
if(manual){
 local.state.elapsed=snapshot.elapsed+(snapshot.running?Math.max(0,Date.now()-snapshot.at):0);
 if(snapshot.running)local.command('start',Date.now())
}
function saveMode(now){
 try{
  if(manual)window.sessionStorage.setItem(manualKey,JSON.stringify({elapsed:timer.elapsed,running:timer.running,at:now}));
  else window.sessionStorage.removeItem(manualKey)
 }catch{}
}
function changeMode(next){
 if(desktop||manual===next)return;
 sync();
 const now=Date.now(),previous=timer;
 manual=next;
 local=createTracker(now,manual?Infinity:10000);
 timer=local.state;
 timer.elapsed=previous.elapsed;
 if(previous.running)local.command('start',now);
 lastActivity=now;
 saveMode(now);paint()
}
$('trackModes').hidden=desktop;
$('autoTrack').onclick=()=>changeMode(false);
$('manualTrack').onclick=()=>changeMode(true);
let timer=local.state,connected=!desktop,lastActivity=Date.now();
function format(ms){
 const secs=Math.max(0,Math.floor(ms/1000));
 return (secs>=3600?pad(Math.floor(secs/3600))+':':'')+pad(Math.floor(secs/60)%60)+':'+pad(secs%60)
}
const pomoKey='haru-pomodoro-v1';
let savedPomo;
try{savedPomo=JSON.parse(window.sessionStorage.getItem(pomoKey))}catch{}
const pomo=createPomodoro(savedPomo);
const timerWindow=$('timerWindow'),alarm=$('alarm');
let selectedTab='track',wakeUp;
function selectTab(name){
 selectedTab=name;
 for(const id of ['track','pomo']){
  const active=name===id,tab=$(id+'Tab');
  tab.setAttribute('aria-selected',String(active));
  tab.tabIndex=active?0:-1;
  $(id+'Panel').hidden=!active
 }
 if(timerWindow.open)$(name+'Tab').focus();
 paint()
}
function updatePomo(action){
 pomo.command(action,Date.now());
 try{window.sessionStorage.setItem(pomoKey,JSON.stringify(pomo.state))}catch{}
 scheduleAlarm();paint()
}
function scheduleAlarm(){
 clearTimeout(wakeUp);
 if(pomo.state.deadline!==null&&pomo.remaining(Date.now())>0){
  wakeUp=setTimeout(()=>{paint();if(pomo.remaining(Date.now())>0)scheduleAlarm()},pomo.remaining(Date.now()))
 }
}
function finishAlarm(startNext){
 if(alarm.open)alarm.close();
 updatePomo('next');
 if(startNext)updatePomo('start')
}
function paint(){
 const t=timer,clock=format(t.elapsed);
 const left=pomo.remaining(Date.now()),p=pomo.state;
 const countdown=format(Math.ceil(left/1000)*1000),counting=p.deadline!==null;
 const showPomo=counting||left<pomo.duration()||p.rest;
 const showTrack=t.running||t.elapsed||t.pausedByIdle;
 const trackLabel=(!t.running?'정지 ':'')+clock;
 const pomoLabel=(!counting?'정지 ':p.rest?'휴식 ':'')+countdown;
 const label=left===0?'00:00 종료':showPomo&&(selectedTab==='pomo'||!showTrack)?pomoLabel:showTrack?trackLabel:'';
 $('timerLabel').innerHTML=label||'집중<span class="wide"> 타이머</span>';
 document.title=label?label+' | 하루계획':'하루계획 | 일정 캘린더';
 $('clock').textContent=clock;
 $('scope').textContent=manual?'다른 앱 사용 중이나 자리를 비운 시간도 포함합니다.':!desktop?'이 탭의 터치·키보드·마우스 입력이 10초간 없으면 멈춥니다.':!connected?'Windows 연결 끊김':t.keyboardRecent?'Windows 전체 · 최근 10초 내 키보드 입력 감지':'Windows 전체 · 키보드 및 마우스 감지 중';
 $('connectHelp').hidden=!desktop||connected;
 $('autoTrack').setAttribute('aria-pressed',String(!manual));
 $('manualTrack').setAttribute('aria-pressed',String(manual));
 $('toggle').textContent=t.pausedByIdle?'자동 재개 끄기':t.running?'일시정지':t.elapsed?'계속하기':'시작';
 $('toggle').disabled=$('reset').disabled=!connected;
 $('reason').textContent=!connected?'실행기 연결 대기':t.pausedByIdle?'입력 대기 · 자동 일시정지':t.running?'집중 시간 측정 중':t.elapsed?'일시정지':manual?'직접 멈출 때까지 기록합니다':'입력 활동 시간만 기록합니다';
 $('pomoPhase').textContent=p.rest?'휴식 시간':'집중 시간';
 $('pomoClock').textContent=countdown;
 $('pomoToggle').textContent=counting?'일시정지':left<pomo.duration()?'계속하기':'시작';
 if(left===0&&!alarm.open){
  $('alarmMessage').textContent=p.rest?'휴식이 끝났어요':'집중 시간이 끝났어요';
  $('alarmNext').textContent=p.rest?'25분 집중 시작':'5분 휴식 시작';
  alarm.showModal()
 }
 const current=key(new Date());
 if(current!==today){today=current;render()}
}
let queue=Promise.resolve(),busy=false;
function sync(action=''){
 if(!desktop){
  const now=Date.now();
  local.observe(now,now-lastActivity);
  if(action){local.command(action,now);saveMode(now)}
  paint();return
 }
 if(!action&&busy)return;
 busy=true;
 queue=queue.then(async()=>{
  try{
   const response=await fetch(activityURL+(action?'?action='+action:''),{method:action?'POST':'GET',headers:{'X-Haru':fileKey||'1'},signal:AbortSignal.timeout(3000)});
   if(!response.ok)throw Error();
   timer=await response.json();connected=true
  }catch{connected=false}
  finally{busy=false;paint()}
 })
}
$('focusBtn').onclick=()=>{
 if(timerWindow.open){timerWindow.close();return}
 timerWindow.show();selectTab(selectedTab);sync()
};
$('timerMin').onclick=()=>timerWindow.close();
$('timerClose').onclick=()=>{timerWindow.close();selectTab('track')};
for(const id of ['track','pomo']){
 const tab=$(id+'Tab');
 tab.onclick=()=>selectTab(id);
 tab.onkeydown=e=>{
  if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
   e.preventDefault();
   selectTab(e.key==='Home'?'track':e.key==='End'?'pomo':id==='track'?'pomo':'track')
  }
 }
}
$('toggle').onclick=()=>sync(timer.running||timer.pausedByIdle?'pause':'start');
$('reset').onclick=()=>sync('reset');
$('pomoToggle').onclick=()=>updatePomo(pomo.state.deadline===null?'start':'pause');
$('pomoReset').onclick=()=>updatePomo('reset');
$('alarmAck').onclick=()=>finishAlarm(false);
$('alarmNext').onclick=()=>finishAlarm(true);
alarm.oncancel=e=>{e.preventDefault();finishAlarm(false)};
const bar=$('windowBar');
let drag;
function positionTimer(x,y){
 const r=timerWindow.getBoundingClientRect();
 Object.assign(timerWindow.style,{margin:'0',inset:'auto',
  left:Math.max(0,Math.min(x,window.innerWidth-r.width))+'px',
  top:Math.max(0,Math.min(y,window.innerHeight-r.height))+'px'})
}
bar.onpointerdown=e=>{
 if(e.button!==0||e.target.closest('button'))return;
 const r=timerWindow.getBoundingClientRect();
 drag={x:e.clientX-r.left,y:e.clientY-r.top};bar.setPointerCapture(e.pointerId)
};
bar.onpointermove=e=>{if(drag)positionTimer(e.clientX-drag.x,e.clientY-drag.y)};
bar.onlostpointercapture=()=>{drag=null};
window.addEventListener('resize',()=>{
 if(timerWindow.open&&timerWindow.style.left){
  const r=timerWindow.getBoundingClientRect();positionTimer(r.left,r.top)
 }
});
scheduleAlarm();
if(!desktop){
 const activity=()=>{
  const now=Date.now();
  local.observe(now,0);lastActivity=now;
 };
 for(const event of ['pointermove','pointerdown','keydown','wheel','click','touchstart','touchmove','input'])window.addEventListener(event,activity,{passive:true,capture:true});
}
document.addEventListener('visibilitychange',()=>{paint();sync()});
window.addEventListener('focus',()=>sync());
sync();
setInterval(()=>{if(desktop)paint();sync()},500);
$('transfer').onclick=()=>{
 show('일정 백업',`<p class="note">일정은 기기와 브라우저별로 저장됩니다. 다른 기기로 옮기려면 여기서 내보낸 파일을 새 기기에서 가져오세요.</p>
 <div class="actions"><button id="exportData">내보내기</button><button id="importData">가져오기</button></div>
 <input hidden type="file" id="backup" accept=".json">`);
 $('exportData').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(state)],{type:'application/json'}));
  a.download='하루계획-'+today+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 };
 $('importData').onclick=()=>$('backup').click();
 $('backup').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
   const data=JSON.parse(await file.text());
   const validDate=v=>typeof v==='string'&&key(date(v))===v;
   const validTime=v=>typeof v==='string'&&/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(v);
   if(![0,1].includes(data.first)||!Array.isArray(data.items)||!data.items.every(t=>
    typeof t.name==='string'&&typeof t.memo==='string'&&validDate(t.start)&&typeof t.repeat==='boolean'&&
    (t.repeat?(t.end==null||(validDate(t.end)&&t.end>=t.start))&&Array.isArray(t.days)&&t.days.every(n=>Number.isInteger(n)&&n>=0&&n<7)&&validTime(t.time)&&validTime(t.until):
    t.short===true?t.start===t.end&&validTime(t.time)&&validTime(t.until)&&t.time<t.until&&typeof t.must==='boolean':
    !t.short&&(validDate(t.end)||(t.end===null&&t.must===false))&&[t.minutes,t.buffer,t.progress].every(Number.isFinite))))throw Error();
   if(state.items.length&&!confirm('현재 일정을 백업 파일의 일정으로 교체할까요?'))return;
   state=data;save();modal.close()
  }catch{alert('하루계획 백업 파일을 확인하세요.')}
 };
};

