const $=s=>document.querySelector(s),root=$('main'),statusText=t=>$('#status').textContent=t,
esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),
room=location.hash.slice(1),local=room.startsWith('tab-'),key=room||'tab-'+Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
let channel,link,peer,last,questions=bank,s,historyList=[],startTime=0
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
 }else{root.className='admin';setup();try{let saved=JSON.parse(sessionStorage.getItem(key));if(saved){s=saved.s;questions=saved.questions;update()}}catch{};statusText(local?'تحكّم محلي':'جاري الربط…')}
 if(!local)connect()
 if(!room)setTimeout(()=>{if($('#qr')&&!$('#qr img'))$('#qr').textContent='تعذّر تحميل الرمز. حدّث الصفحة أو استخدم تبويب ثاني.'},12000)
}
function setup(){
 try{sessionStorage.removeItem(key)}catch{}
 root.innerHTML=`<section><h2>جهّز المسابقة</h2><div class="row">عدد الفرق<select onchange="count(this.value)"><option>2</option><option>3</option><option>4</option></select></div>
 ${['الصقور','الأسود','النسور','النمور'].map((t,i)=>`<div class="row entry"><input maxlength="18" value="${t}"><input type="color" value="${['#62d9ae','#ff868f','#83baff','#ffd492'][i]}"></div>`).join('')}
 <article><b id="bank"></b><p>اختار ملفك لتلعب كل أسئلته بالترتيب</p><label class="btn" style="display:block">استيراد Excel<input hidden type="file" accept=".xlsx" onchange="readFile(this)"></label><p id="msg"></p><a href="template.xlsx" download>تحميل قالب Excel</a> · <button onclick="questions=bank;summaryBank()">البنك الأساسي</button></article>
 <button class="primary" style="width:100%" onclick="begin()">ابدأ المسابقة ←</button><p>الفريق الأول ببدأ، وبتقدر تغيّر الدور بأي وقت</p></section>`
 count(2);summaryBank()
}
function count(n){document.querySelectorAll('.entry').forEach((e,i)=>e.style.display=i<n?'flex':'none')}
function summaryBank(){$('#bank').textContent=(questions===bank?'بنك اللعبة':'ملفك')+' · '+questions.length+' أسئلة';$('#msg').textContent=''}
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
function begin(){
 let teams=[...document.querySelectorAll('.entry')].slice(0,+$('select').value).map(e=>({name:e.children[0].value.trim(),color:e.children[1].value,score:0}))
 if(teams.some(t=>!t.name)||new Set(teams.map(t=>t.name)).size!==teams.length)return alert('اختار اسم مختلف لكل فريق')
 s={teams,i:0,turn:0,hits:{}};historyList=[];update()
}
function act(type,n){
 historyList.push(structuredClone(s))
 if(type==='hit'){
 if(n in s.hits){historyList.pop();return}
 s.hits[n]=s.turn;s.teams[s.turn].score+=questions[s.i].a[n].p
 }
 if(type==='team')s.turn=n
 if(type==='pass')s.turn=(s.turn+1)%s.teams.length
 if(type==='next'){s.i++;s.hits={}}
 if(type==='end')s.i=questions.length
 update()
}
function undo(){if(historyList.length){s=historyList.pop();update()}}
function board(d,admin=false){
 const {teams,turn,i,total,g}=d
 if(!g){
 let sorted=[...teams].sort((a,b)=>b.score-a.score)
 return '<h1>🏆 '+sorted.filter(t=>t.score===sorted[0].score).map(t=>esc(t.name)).join(' و ')+'</h1>'+sorted.map(t=>`<article class="team" style="--c:${esc(t.color)}">${esc(t.name)}<strong>${Number(t.score)}</strong></article>`).join('')
 }
 const full=Object.keys(d.hits).length===10
 return `<div class="row">${teams.map((t,k)=>`<button class="team ${turn===k&&!full?'on':''}" style="--c:${esc(t.color)}" ${admin?'onclick="act(\'team\','+k+')"':'tabindex="-1"'}>${esc(t.name)}<strong>${Number(t.score)}</strong></button>`).join('')}</div>
 <p>السؤال ${Number(i)+1} من ${Number(total)} &nbsp; ✦ &nbsp; ${esc(g.category)} &nbsp; · &nbsp; <b>${full?'اكتمل السؤال':'الدور على '+esc(teams[turn].name)}</b></p>
 <h1>${esc(g.q)}</h1><div class="grid">${g.a.map((x,k)=>{
 let t=teams[d.hits[k]],tag=admin?'button':'div'
 return `<${tag} class="card ${t?'hit':''}" style="--c:${esc(t?.color||'white')}" ${admin?(t?'disabled':'onclick="act(\'hit\','+k+')"'):''}><i>${String(k+1).padStart(2,'0')}</i><span>${t||admin?esc(x.name):'• • •'}${t?'<small style="display:block;color:inherit">'+esc(t.name)+'</small>':''}</span><b>${Number(x.p)}</b></${tag}>`
 }).join('')}</div>`
}
function update(){
 try{sessionStorage.setItem(key,JSON.stringify({s,questions}))}catch{}
 startTime=Date.now()
 const g=questions[s.i],full=Object.keys(s.hits).length===10
 last={...s,total:questions.length,g:g&&{...g,a:g.a.map((x,k)=>k in s.hits?x:{p:x.p})}}
 send()
 root.innerHTML=board({...last,g},true)+
 (g?`<div class="row">${full?'':'<button class="danger" onclick="act(\'pass\')">غلط · التالي</button><button onclick="startTime=Date.now()">↻ <span id="time">0</span> ث</button>'}
 <button class="primary" onclick="if(${full}||confirm('إنهاء السؤال؟'))act('next')">${s.i===questions.length-1?'النتيجة':'السؤال التالي'}</button></div>`:'')+
 `<div class="row"><button onclick="undo()" ${historyList.length?'':'disabled'}>تراجع</button>${g?'<button onclick="if(confirm(\'عرض النتائج النهائية؟\'))act(\'end\')">إنهاء اللعبة</button>':'<button onclick="setup()">لعبة جديدة</button>'}</div>`
}
setInterval(()=>{if($('#time'))$('#time').textContent=Math.floor((Date.now()-startTime)/1000)},250)
if(room&&!local)$('#status').onclick=()=>{if(!link?.open){peer.destroy();connect()}}
boot()
