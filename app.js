const $=s=>document.querySelector(s),root=$('main'),statusText=t=>$('#status').textContent=t,
esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),
room=location.hash.slice(1),local=room.startsWith('tab-'),key=room||'tab-'+Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
let channel,link,peer,last,questions=bank,s,historyList=[],startTime=0
let order=[],seen=new Set()
const seenKey='quiz-seen:'+location.pathname
try{seen=new Set(JSON.parse(sessionStorage.getItem(seenKey)||'[]'))}catch{}
function identity(q){
 return q.normalize('NFKC').toLowerCase().replace(/[ـ\u064b-\u065f]/gu,'').replace(/\s+/gu,' ').trim().replace(/[؟?!.، ]+$/u,'')
}
function available(){
 const used=new Set(seen), pool=[]
 questions.forEach(({q},i)=>{
  const id=identity(q)
  if(!used.has(id)){pool.push(i);used.add(id)}
 })
 return pool
}
function resetSeen(){
 if(!confirm('بدء جلسة جديدة؟ ممكن تظهر الأسئلة السابقة مرة ثانية.'))return
 seen.clear()
 try{sessionStorage.removeItem(seenKey)}catch{}
 summaryBank()
}
function send(){if(channel)channel.postMessage(last);if(link?.open)link.send(last)}
function receive(data){if(!room){last=data;root.innerHTML=board(data)}}
function connect(){
 peer=new Peer()
 peer.on('error',()=>statusText('تعذّر الربط · جرّب إعادة الاتصال'))
 peer.on('disconnected',()=>{if(!peer.destroyed)peer.reconnect()})
 function bind(c){
 c.on('open',()=>{
 if(link?.open){c.close();return}
 link=c;statusText('● متصل')
 if(room)send();else if(!last)root.innerHTML='<section><h2>تم ربط الهاتف</h2>بانتظار بدء المسابقة…</section>'
 })
 c.on('data',receive)
 c.on('close',()=>{if(link===c){link=null;statusText(room?'انقطع الاتصال · اضغط للربط':'انقطع الاتصال')}})
 }
 if(room)peer.on('open',()=>bind(peer.connect(room,{reliable:true})))
 else{
 peer.on('connection',bind)
 peer.on('open',id=>{
 if(!$('#qr'))return
 let qr=qrcode(0,'M');qr.addData(location.href.split('#')[0]+'#'+id);qr.make()
 $('#qr').innerHTML=qr.createImgTag(6,24);statusText('شاشة الجمهور')
 })
 }
}
function boot(){
 if(local||!room){channel=new BroadcastChannel(key);channel.onmessage=e=>receive(e.data)}
 if(!room){
 root.innerHTML=`<section><b>✦ &nbsp; تحدّي الفرق &nbsp; ✦</b><h1>جاهزين للعشرة؟</h1>امسح الرمز بكاميرا تلفونك للتحكّم<div id="qr"><p>جاري تجهيز الرمز…</p></div><p>خلّي هاي الشاشة مفتوحة للجمهور</p><a class="btn" style="display:block" target="_blank" href="#${key}">فتح التحكّم بتبويب ثاني</a><p>من فريقين لأربعة · عشر إجابات لكل سؤال</p></section>`
 }else{root.className='admin';setup(false);try{let saved=JSON.parse(sessionStorage.getItem(key));if(saved){s=saved.s;questions=saved.builtin?bank:saved.questions;order=saved.order||questions.map((_,i)=>i);s.total??=questions.length;update()}}catch{};statusText(local?'تحكّم محلي':'جاري الربط…')}
 if(!local)connect()
 if(!room)setTimeout(()=>{if($('#qr')&&!$('#qr img'))$('#qr').textContent='تعذّر تحميل الرمز. حدّث الصفحة أو استخدم تبويب ثاني.'},12000)
}
function setup(clear=true){
 if(clear)
 try{sessionStorage.removeItem(key)}catch{}
 root.innerHTML=`<section><h2>جهّز المسابقة</h2><div class="row">عدد الفرق<select onchange="count(this.value)"><option>2</option><option>3</option><option>4</option></select></div>
 ${['الصقور','الأسود','النسور','النمور'].map((t,i)=>`<div class="row entry"><input maxlength="18" value="${t}"><input type="color" value="${['#62d9ae','#ff868f','#83baff','#ffd492'][i]}"></div>`).join('')}
 <article><b id="bank"></b><p>سحب عشوائي بدون تكرار</p><label class="btn" style="display:block">استيراد Excel<input hidden type="file" accept=".xlsx" onchange="readFile(this)"></label><p id="msg"></p><a href="template.xlsx" download>تحميل قالب Excel</a> · <button onclick="questions=bank;summaryBank()">البنك الأساسي</button></article><button hidden id="reset" onclick="resetSeen()">بدء جلسة جديدة</button>
 <label class="row">عدد الجولات<select id="rounds"></select></label><p>كل جولة سؤال واحد · النقاط بتتجمع لآخر اللعبة</p>
 <button class="primary" style="width:100%" onclick="chooseCategory(true)">اختار تصنيف الجولة الأولى ←</button><p>الفريق الأول ببدأ، وبتقدر تغيّر الدور بأي وقت</p></section>`
 count(2);summaryBank()
}
function count(n){document.querySelectorAll('.entry').forEach((e,i)=>e.style.display=i<n?'flex':'none')}
function summaryBank(){
 const rounds=$('#rounds'), pool=available()
 $('#reset').hidden=pool.length>0
 rounds.disabled=$('.primary').disabled=!pool.length
 rounds.replaceChildren(...pool.slice(0,20).map((_,i)=>new Option(i+1,i+1)))
 rounds.value=Math.min(20,pool.length)
 $('#bank').textContent=(questions===bank?'بنك اللعبة':'ملفك')+' · المتاح '+pool.length+' من '+questions.length;$('#msg').textContent=pool.length?'':'خلصت الأسئلة. استورد أسئلة جديدة أو ابدأ جلسة جديدة.'}
async function parse(buffer){
 const w=new ExcelJS.Workbook();await w.xlsx.load(buffer)
 const groups=new Map()
 w.worksheets[0].eachRow((r,i)=>{
 if(i===1)return
 const [id,category,q,name,score]=[1,2,3,4,5].map(j=>r.getCell(j).text.trim())
 const p=Number(score)
 if(!id||!q||!name||!Number.isSafeInteger(p)||p<=0)throw Error('راجع بيانات الصف '+i+' والنقاط الصحيحة الموجبة')
 if(!groups.has(id))groups.set(id,{category,q,a:[]})
 let g=groups.get(id)
 if(g.q!==q||g.category!==category||g.a.some(x=>x.name===name))throw Error('تكرار إجابة أو اختلاف السؤال أو التصنيف في الصف '+i)
 g.a.push({name,p})
 })
 if(!groups.size)throw Error('الملف فارغ')
 for(let [id,g] of groups)if(g.a.length!==10)throw Error('السؤال '+id+' لازم يكون إله عشر إجابات')
 return [...groups.values()]
}
async function readFile(input){
 try{questions=await parse(await input.files[0].arrayBuffer());summaryBank()}
 catch(e){$('#msg').textContent='ما تم الاستيراد. '+e.message}
 input.value=''
}
function chooseCategory(first){
 const round=first?0:s.i+1
 // Undoing a round transition keeps the already revealed question in its slot.
 if(!first && seen.has(identity(questions[order[round]].q)))return act('next')
 const pool=available()
 const counts=new Map()
 for(const i of pool){
  const category=questions[i].category
  counts.set(category,(counts.get(category)||0)+1)
 }
 const dialog=document.createElement('dialog')
 dialog.innerHTML=`<h2>شو تصنيف السؤال ${round+1}؟</h2>
 <p>اضغط على التصنيف لعرض سؤال عشوائي. الرقم هو عدد الأسئلة المتبقية.</p>
 <div class="grid"></div><button class="cancel">إلغاء</button>`
 function option(label,count,category){
  const button=document.createElement('button')
  button.textContent=label+' · '+count
  if(category===undefined)button.className='primary'
  button.onclick=()=>{
   dialog.close()
   if(first)begin(category)
   else if(selectQuestion(round,category))act('next')
  }
  dialog.querySelector('.grid').append(button)
 }
 option('كل التصنيفات',pool.length)
 for(const [category,count] of counts)option(category||'بدون تصنيف',count,category)
 dialog.querySelector('.cancel').onclick=()=>dialog.close()
 dialog.onclose=()=>dialog.remove()
 document.body.append(dialog)
 dialog.showModal()
}
function selectQuestion(round,category){
 const index=order.findIndex((id,k)=>k>=round && (category===undefined||questions[id].category===category))
 if(index<0)return false
 ;[order[round],order[index]]=[order[index],order[round]]
 return true
}
function begin(category){
 let teams=[...document.querySelectorAll('.entry')].slice(0,+$('select').value).map(e=>({name:e.children[0].value.trim(),color:e.children[1].value,score:0}))
 if(teams.some(t=>!t.name)||new Set(teams.map(t=>t.name)).size!==teams.length)return alert('اختار اسم مختلف لكل فريق')
 order=available()
 if(!order.length)return
 for(let i=order.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1))
  ;[order[i],order[j]]=[order[j],order[i]]
 }
 if(!selectQuestion(0,category))return
 s={teams,total:Number($("#rounds").value),i:0,turn:0,hits:{}};historyList=[];update()
}
function act(type,n){
 historyList.push(structuredClone(s))
 if(type==='hit'){
 if(n in s.hits){historyList.pop();return}
 s.hits[n]=s.turn;s.teams[s.turn].score+=questions[order[s.i]].a[n].p
 }
 if(type==='team')s.turn=n
 if(type==='pass')s.turn=(s.turn+1)%s.teams.length
 if(type==='next'){s.i++;s.hits={}}
 if(type==='end')s.i=s.total
 update()
}
function undo(){if(historyList.length){s=historyList.pop();update()}}
function board(d,admin=false){
 const {teams,turn,i,total,g}=d
 if(!g){
 let sorted=[...teams].sort((a,b)=>b.score-a.score)
 return '<h1>🏆 '+sorted.filter(t=>t.score===sorted[0].score).map(t=>esc(t.name)).join(' و ')+'</h1>'+sorted.map(t=>`<article class="team" style="--c:${esc(t.color)}">${esc(t.name)}<strong>${Number(t.score)}</strong></article><button hidden id="reset" onclick="resetSeen()">بدء جلسة جديدة</button>`).join('')
 }
 const full=Object.keys(d.hits).length===10
 return `<div class="row">${teams.map((t,k)=>`<button class="team ${turn===k&&!full?'on':''}" style="--c:${esc(t.color)}" ${admin?'onclick="act(\'team\','+k+')"':'tabindex="-1"'}>${esc(t.name)}<strong>${Number(t.score)}</strong></button>`).join('')}</div>
 <p>الجولة ${Number(i)+1} من ${Number(total)} &nbsp; ✦ &nbsp; ${esc(g.category)} &nbsp; · &nbsp; <b>${full?'اكتملت الجولة':'الدور على '+esc(teams[turn].name)}</b></p>
 <h1>${esc(g.q)}</h1><div class="grid">${g.a.map((x,k)=>{
 let t=teams[d.hits[k]],tag=admin?'button':'div'
 return `<${tag} class="card ${t?'hit':''}" style="--c:${esc(t?.color||'white')}" ${admin?(t?'disabled':'onclick="act(\'hit\','+k+')"'):''}><i>${String(k+1).padStart(2,'0')}</i><span>${t||admin?esc(x.name):'• • •'}${t?'<small style="display:block;color:inherit">'+esc(t.name)+'</small>':''}</span><b>${Number(x.p)}</b></${tag}>`
 }).join('')}</div>`
}
function update(){
 if(s.i<s.total){
  seen.add(identity(questions[order[s.i]].q))
  try{sessionStorage.setItem(seenKey,JSON.stringify([...seen]))}catch{}
 }
 try{sessionStorage.setItem(key,JSON.stringify({s,questions,order,builtin:questions===bank}))}catch{}
 startTime=Date.now()
 const g=s.i<s.total?questions[order[s.i]]:null,full=Object.keys(s.hits).length===10
 last={...s,g:g&&{...g,a:g.a.map((x,k)=>k in s.hits?x:{p:x.p})}}
 send()
 root.innerHTML=board({...last,g},true)+
 (g?`<div class="row">${full?'':'<button class="danger" onclick="act(\'pass\')">غلط · التالي</button><button onclick="startTime=Date.now()">↻ <span id="time">0</span> ث</button>'}
 <button class="primary" onclick="if(${s.i+1<s.total})chooseCategory(false);else if(${full}||confirm('إنهاء الجولة؟'))act('next')">${s.i===s.total-1?'النتيجة':'السؤال التالي · اختيار التصنيف'}</button></div>`:'')+
 `<div class="row"><button onclick="undo()" ${historyList.length?'':'disabled'}>تراجع</button>${g?'<button onclick="if(confirm(\'عرض النتائج النهائية؟\'))act(\'end\')">إنهاء اللعبة</button>':'<button onclick="setup()">لعبة جديدة</button>'}</div>`
}
setInterval(()=>{if($('#time'))$('#time').textContent=Math.floor((Date.now()-startTime)/1000)},250)
if(room&&!local)$('#status').onclick=()=>{if(!link?.open){peer.destroy();connect()}}
boot()
