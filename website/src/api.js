const uid=()=>crypto.randomUUID(),now=()=>Date.now(),day=()=>new Date().toISOString().slice(0,10)
function check(ok,msg='Invalid request',status=400){if(!ok)throw Object.assign(new Error(msg),{status})}
function str(x,n=100){check(typeof x==='string'&&x.trim()&&x.length<=n,'Check the text and length');return x.trim()}
function num(x,min=1,max=100000){check(Number.isSafeInteger(x)&&x>=min&&x<=max,'Check the amount');return x}
function link(x){if(!x)return '';check(/^https:\/\//.test(str(x,1000)),'Only HTTPS links');return new URL(x).href}
const json=x=>Response.json(x,{headers:{'Cache-Control':'no-store'}})
const asset=(data,type,publicAds=false)=>new Response(data,{headers:{'Content-Type':type+'; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':publicAds?"default-src 'self'; script-src 'self' https://*.googlesyndication.com https://*.doubleclick.net https://adservice.google.com https://www.googletagservices.com; frame-src https://*.doubleclick.net https://*.googlesyndication.com https://*.google.com; connect-src 'self' https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; media-src 'self' blob: https:; object-src 'none'; base-uri 'none'":"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; media-src 'self' blob:; object-src 'none'; base-uri 'none'"}})
async function route(req,env,ctx){
const url=new URL(req.url),p=url.pathname,h=k=>req.headers.get(k)||'',post=req.method==='POST',get=req.method==='GET',[,act,raw]=p.split('/'),id=(raw||'').replace(/\.mp4$/,'')
if(post&&p==='/_films')return publishFilms(req,env)
if(post&&p==='/_publish')return publishWeb(req,env)
const browser=h('oai-authenticated-user-id'),admin=!!(browser&&env.OWNER_EMAIL&&h('oai-authenticated-user-email').trim().toLowerCase()===env.OWNER_EMAIL.trim().toLowerCase())
if(get&&(act==='story'||['/politics','/business','/general-news','/about','/contact','/editorial','/corrections','/news','/terms','/','/connect','/account','/advertise','/watch','/guide','/upload','/privacy'].includes(p)))return webAsset(env,'html',html,'text/html')
if(get&&p==='/style.css')return webAsset(env,'css',css,'text/css')
if(get&&p==='/app.js')return webAsset(env,'js',js,'application/javascript')
if(get&&(p==='/covers.png'||p==='/signal.jpg'))return p==='/signal.jpg'?webImage(env,'signal',signal):webImage(env,'covers',covers)
if(get&&p==='/features.jpg')return webImage(env,'features',features)
if(get&&p==='/news.jpg')return webImage(env,'newsArt',newsArt)
if(get&&p==='/_release'){
 const r=await deployed(env)
 return json({active:backendDigest,requested:r?.backend||null,sha:r?.sha||null,pending:!!r?.backend&&r.backend!==backendDigest,migrations:schemaVersions})
}
if(get&&p==='/health')return json({ok:true,ai:false})
const db=env.DB,q=(sql,...a)=>db.prepare(sql).bind(...a),one=(...a)=>q(...a).first(),run=(...a)=>q(...a).run(),all=async(...a)=>(await q(...a).all()).results
const positions=['banner','inline','sidebar','feature','video','reward']
const settings=async()=>JSON.parse((await one("SELECT v FROM config WHERE k='ad-settings:v1'"))?.v||'{"disabled":[]}')
const eligible=(a,k)=>(a.placements||['reward']).includes(k)
const rewardAd=async()=> (await settings()).disabled.includes('reward')?null:(await all('SELECT * FROM ads WHERE active=1 ORDER BY random()')).find(r=>eligible(JSON.parse(r.v),'reward'))
if(get&&p==='/ads.txt'){
 const s=await settings()
 return asset(s.googleWeb?'google.com, '+s.client.slice(3)+', DIRECT, f08c47fec0942fa0\n':'','text/plain')
}
if(get&&p==='/placements'){
 const s=await settings(),slots={}
 for(const {v} of await all('SELECT v FROM ads WHERE active=1 ORDER BY random()')){
 const a=JSON.parse(v)
 for(const k of positions)if(k!=='reward'&&!s.disabled.includes(k)&&eligible(a,k))slots[k]??=a
 }
 if(!s.disabled.includes('banner')&&!s.googleWeb&&!s.googleMobile)slots.banner??={brand:'Qicket',headline:'Reach viewers on Qicket',detail:'Explore sponsorships for international news and short films.',house:true,url:url.origin+'/advertise'}
 return json({...s,slots})
}
const token=h('authorization').replace(/^Bearer /,'')
if(!get&&req.method!=='HEAD'){check(!h('origin')||h('origin')===url.origin,'Untrusted origin',403);check(h('x-flicker')==='web'||h('authorization').startsWith('Bearer')||p==='/pair','Request rejected',403)}
async function body(){const t=await req.text();check(t.length<8000);return JSON.parse(t)}
if(['/admin','/admin.css','/admin.js','/state','/change'].includes(p)||act==='preview'){
 if(!browser&&p==='/admin')return Response.redirect(url.origin+'/signin-with-chatgpt?return_to=%2Fadmin',302)
 check(admin,'Only the site owner can open the dashboard',403)
 if(p==='/admin')return webAsset(env,'adminHtml',adminHtml,'text/html')
 if(p==='/admin.js')return webAsset(env,'adminJs',adminJs,'application/javascript')
 if(p==='/admin.css')return webAsset(env,'adminCss',adminCss,'text/css')
}
const prices=async()=>JSON.parse((await one("SELECT v FROM config WHERE k='prices'"))?.v||'{"cost":5,"reward":5,"currency":"USD"}')
if(get&&p==='/daily-feed.json')return json(statusOf(await refreshNews(one,run,'international:daily-lock')))
async function news(){
const auto=await cachedNews(one)
const byID=new Map(((await deployed(env))?.reports??reports).map(r=>[r.id,{...r,active:true}]))
for(const r of auto.items)byID.set(r.id,r);for(const row of await all("SELECT v FROM config WHERE k LIKE 'story:%'")){const r=JSON.parse(row.v);byID.set(r.id,r)}
return [...byID.values()].sort((a,b)=>b.date.localeCompare(a.date)||(b.changed||0)-(a.changed||0))
}
if(p==='/news.json'&&get){
 const snapshot=await cachedNews(one)
 if(snapshot.next<=now()){
 const update=refreshNews(one,run).catch(e=>{console.error("Daily feed",e.message);return snapshot})
 if(ctx)ctx.waitUntil(update);if(!snapshot.items.length)await update
 }
 return json((await news()).filter(r=>r.active))
}
if(admin&&(p==='/state'||p==='/change')){
 if(p==='/change'){
 check(post)
 const b=await body(),i=b.id||'',a=b.action
 let tasks=[],detail=a
 switch(a){
 case 'prices':{
 const old=await prices()
 check(/^[A-Z]{3}$/.test(b.currency),'Use an uppercase currency code')
 check(old.currency===b.currency||!(await one('SELECT 1 FROM payments UNION ALL SELECT 1 FROM ads WHERE rate>0 UNION ALL SELECT 1 FROM events WHERE amount>0 LIMIT 1')),'Currency already in use')
 tasks=[q("INSERT OR REPLACE INTO config VALUES('prices',?)",JSON.stringify({currency:b.currency,cost:num(b.cost),reward:num(b.reward)}))];detail='Updated coin pricing';break}
 case 'user':tasks=[q('UPDATE people SET blocked=? WHERE name=?',+!!b.block,i),q('DELETE FROM sessions WHERE uid=(SELECT uid FROM people WHERE name=?)',i),q('DELETE FROM codes WHERE uid=(SELECT uid FROM people WHERE name=?)',i)];detail=(b.block?'Suspended ':'Restored ')+i;break
 case 'balance':{
 const delta=num(b.delta,-100000)
 check((await one('SELECT coins FROM people WHERE name=?',i))?.coins+delta>=0,'Insufficient balance')
 tasks=[q('UPDATE people SET coins=coins+? WHERE name=? AND coins+?>=0',delta,i,delta)];detail=i+' · '+delta+' coins · '+str(b.note,140);break}
 case 'review':{
 check(['pending','published','rejected'].includes(b.previous)&&['published','rejected'].includes(b.state))
 const c=await one('SELECT title,state FROM clips WHERE id=?',i)
 check(c?.state===b.previous,'Refresh and retry')
 tasks=[q('UPDATE clips SET state=?,feedback=?,cost=?,created=? WHERE id=? AND state=?',b.state,b.state==='rejected'?str(b.feedback,300):'',b.cost==null?null:num(b.cost),now(),i,b.previous)]
 detail=b.state+' · '+c.title;break}
 case 'adSettings':{
 const s={disabled:positions.filter(k=>b.disabled.includes(k)),googleWeb:!!b.googleWeb,googleMobile:!!b.googleMobile,units:{}}
 for(const k of ['banner','inline','sidebar']){
 const id=String(b.units?.[k]||'').trim()
 check(!id||/^\d{6,16}$/.test(id),'Use numeric AdSense unit IDs')
 s.units[k]=id
 }
 s.client=String(b.client||'').trim()
 check(!s.client||/^ca-pub-\d{16}$/.test(s.client),'Check publisher ID')
 check(!s.googleWeb||s.client&&Object.values(s.units).some(Boolean),'Enter publisher and ad unit IDs')
 for(const k of ['android','ios']){
 s[k]=String(b[k]||'').trim()
 check(!s[k]||/^(test|ca-app-pub-\d{16}\/\d{10})$/.test(s[k]),'Check mobile unit ID')
 }
 check(!s.googleMobile||s.android||s.ios,'Enter a mobile unit or test')
 tasks=[q("INSERT OR REPLACE INTO config VALUES('ad-settings:v1',?)",JSON.stringify(s))]
 detail='Updated ad placements';break}
 case 'campaign':{
 const k=i||uid(),rate=b.demo?0:num(b.rate,0,1000000),v={id:k,brand:str(b.brand,70),headline:str(b.headline),detail:String(b.detail||'').slice(0,240),image:link(b.image),url:link(b.url),demo:!!b.demo,video:link(b.video),placements:positions.filter(k=>(b.placements||['reward']).includes(k))}
 check(v.placements.length,'Choose a placement')
 check(!v.placements.includes('video')||v.video,'Enter an HTTPS MP4 for pre-roll')
 tasks=[q('INSERT OR REPLACE INTO ads VALUES(?,?,?,?)',k,JSON.stringify(v),+!!b.active,rate),q('DELETE FROM views WHERE ad=?',k)]
 detail='Updated campaign · '+v.brand;break}
 case 'payment':{
 check(['Plus','Sponsorship','Other'].includes(b.source)&&/^\d{4}-\d\d-\d\d$/.test(b.day)&&b.day<=day()&&b.amount)
 const note=str(b.note,120);check(!await one('SELECT 1 FROM payments WHERE source=? AND note=? AND void=0',b.source,note),'Reference already recorded')
 tasks=[q('INSERT INTO payments VALUES(?,?,?,?,?,0)',uid(),b.day,b.source,note,num(b.amount,-1e9,1e9))];detail='Recorded · '+note;break}
 case 'void':tasks=[q('UPDATE payments SET void=1 WHERE id=?',i)];detail='Voided receipt';break
 case 'visibility':{
 const r=(await news()).find(x=>x.id===i&&x.syndicated)
 check(r&&typeof b.active==='boolean','Story unavailable')
 tasks=[q('INSERT OR REPLACE INTO config VALUES(?,?)','story:'+i,JSON.stringify({...r,active:b.active}))]
 detail=(b.active?'Restored ':'Hid ')+r.title;break}
 case 'story':{
 const k=i||uid()
 check(/^[a-z0-9-]{2,80}$/.test(k)&&['Politics','Business','General News'].includes(b.category),'Choose a section')
 check(/^\d{4}-\d\d-\d\d$/.test(b.date)&&Number.isFinite(Date.parse(b.date))&&new Date(b.date).toISOString().slice(0,10)===b.date&&b.date<=day(),'Choose a valid story date up to today')
 const article={id:k,changed:now(),title:str(b.title,150),category:b.category,summary:str(b.summary,300),body:str(b.body,5000),source:link(str(b.source,700)),art:num(b.art,0,3),active:!!b.active,date:b.date}
 tasks=[q('INSERT OR REPLACE INTO config VALUES(?,?)','story:'+k,JSON.stringify(article))]
 detail=(article.active?'Published article · ':'Saved draft · ')+article.title;break}
 case 'dismiss':tasks=[q('DELETE FROM leads WHERE id=?',i)];detail='Closed enquiry';break
 default:check(false)
 }
 await db.batch([...tasks,q('INSERT INTO history VALUES(?,?)',now(),detail)])
 }
 const stats=await db.batch([
 q('SELECT name,coins,blocked,(SELECT count(*) FROM clips WHERE owner=name) clips FROM people ORDER BY created DESC'),
 q("SELECT * FROM clips WHERE state!='draft' ORDER BY created DESC"),
 q('SELECT a.*,count(e.id) completed,coalesce(sum(e.amount),0) earned FROM ads a LEFT JOIN events e ON e.campaign=a.id GROUP BY a.id'),
 q('SELECT * FROM payments ORDER BY day DESC'),
 q("SELECT date(stamp/1000,'unixepoch') day,count(*) views,sum(amount) earned FROM events WHERE campaign IS NOT NULL GROUP BY day"),
 q("SELECT coalesce(sum(coins),0) coins FROM events"),q("SELECT * FROM history ORDER BY stamp DESC LIMIT 25"),q('SELECT id,company,email,brief,stamp FROM leads ORDER BY stamp DESC')])
 const [users,videos,ads,payments,daily,spending,history,leads]=stats.map(r=>r.results)
 return json({settings:await settings(),users,videos,ads:ads.map(a=>({...JSON.parse(a.v),rate:a.rate,active:a.active,earned:a.earned,completed:a.completed})),payments,daily,spending,history,leads,dailyNews:statusOf(await cachedNews(one)),news:await news(),prices:await prices()})
}
if(p==='/pair'&&post){
 const code=str((await body()).code,24).toLowerCase()
 const row=await one('DELETE FROM codes WHERE code=? AND expires>? RETURNING uid',code,now())
 check(row,'Invalid or expired code. Request a new code.',401)
 const t=uid()+uid()
 await run('INSERT INTO sessions VALUES(?,?,?)',t,row.uid,now()+2592000000)
 return json({token:t})
}
const u=browser||(token?(await one('SELECT uid FROM sessions WHERE token=? AND expires>?',token,now()))?.uid:null)
const user=u?await one('SELECT * FROM people WHERE uid=?',u):null
check(!user?.blocked,'Account suspended',403)
if(p==='/me')return json({signed:!!browser,owner:user?.name,admin})
if(p==='/register'&&post){
 check(browser&&!user,'Sign in first',401)
 const name=str((await body()).name,24).toLowerCase()
 check(/^[a-z0-9_]{3,24}$/.test(name)&&!['admin','qicket','flicker','support'].includes(name),'Use 3–24 letters, numbers or underscores')
 check((await run('INSERT OR IGNORE INTO people(uid,name,created) VALUES(?,?,?)',browser,name,now())).meta.changes,'Username taken',409)
 return json({name})
}
if(p==='/enquire'&&post){
 check(browser,'Sign in first',401)
 const b=await body()
 check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email),'Enter a valid email')
 check((await one('SELECT count(*) n FROM leads WHERE uid=?',browser)).n<5,'You already have five open enquiries')
 await run('INSERT INTO leads VALUES(?,?,?,?,?,?)',uid(),browser,str(b.company),str(b.email,180),str(b.brief,1000),now())
 return json({})
}
if(p==='/feed'&&get){
 const pr=await prices(),clips=await all("SELECT c.*,coalesce(m.saved,0) saved,coalesce(m.unlocked,0) unlocked FROM clips c JOIN people a ON c.owner=a.name LEFT JOIN marks m ON m.id=c.id AND m.uid=? WHERE a.blocked=0 AND (c.state='published' OR c.owner=?) ORDER BY c.created DESC LIMIT 300",u||'',user?.name||'')
 if(token&&!user)check(false,'Sign in again',401)
 return json({owner:user?.name,coins:user?.coins||0,claimed:user?.claimed===day(),reward:pr.reward,ads:!!await rewardAd(),ai:false,store:false,clips:clips.map(c=>({...c,cost:c.cost??pr.cost,locked:!!(c.premium&&!c.unlocked&&c.owner!==user?.name)}))})
}
if(['media','preview'].includes(act)&&(get||req.method==='HEAD')){
 const c=await one('SELECT c.*,a.blocked FROM clips c JOIN people a ON a.name=c.owner WHERE id=?',id)
 check(c,'Missing video',404)
 if(act==='preview')check(admin&&c.state!=='draft','Private',403)
 else if(c.owner!==user?.name){check(!c.blocked&&c.state==='published','Video unavailable',404);check(!c.premium||user&&await one('SELECT 1 FROM marks WHERE uid=? AND id=? AND unlocked=1',u,id),'Unlock first',403)}
 const obj=await env.BUCKET.get(id,h('range')?{range:req.headers}:{})
 check(obj,'Missing video',404)
 const headers={'Content-Type':'video/mp4','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes','Cache-Control':'private,no-store','Content-Length':String(obj.range?.length??obj.size)}
 if(obj.range)headers['Content-Range']='bytes '+obj.range.offset+'-'+(obj.range.offset+obj.range.length-1)+'/'+obj.size
 return new Response(get?obj.body:null,{headers,status:obj.range?206:200})
}
if(p==='/favicon.ico')return new Response(null,{status:204});check(user,'Please register or sign in',401)
if(p==='/code'&&post&&browser){
 const code=uid().replaceAll('-','').slice(0,16)
 await run('INSERT OR REPLACE INTO codes VALUES(?,?,?)',code,u,now()+300000)
 return json({code})
}
if(p==='/logout'&&post){await run('DELETE FROM sessions WHERE token=?',token);return json({})}
if(p==='/daily'&&post){
 const pr=await prices()
 check((await run('UPDATE people SET claimed=?,coins=coins+? WHERE uid=? AND claimed IS NOT ?',day(),pr.reward,u,day())).meta.changes,'Already claimed today',409)
 return json({})
}
if(p==='/account'&&req.method==='DELETE'){
 const clips=await all('SELECT id FROM clips WHERE owner=?',user.name)
 await db.batch([q('DELETE FROM people WHERE uid=?',u),q('DELETE FROM leads WHERE uid=?',u)])
 if(clips.length)await env.BUCKET.delete(clips.map(c=>c.id))
 return json({})
}
if(p==='/upload'&&post){
 const title=str(decodeURIComponent(h('x-title')),80)
 check(+h('content-length')<=50000000,'Choose a clip under 50 MB')
 const video=await req.arrayBuffer()
 check(video.byteLength<=50000000&&video.byteLength>12&&new TextDecoder().decode(video.slice(4,8))==='ftyp','Choose an MP4 up to 50 MB')
 const k=uid()
 check((await run("INSERT INTO clips(id,owner,title,state,created) SELECT ?,?,?,'draft',? WHERE (SELECT count(*) FROM clips WHERE owner=?)<30",k,user.name,title,now(),user.name)).meta.changes,'30 videos per account. Delete an old video first.')
 try{await env.BUCKET.put(k,video,{httpMetadata:{contentType:'video/mp4'}})}catch(e){await run('DELETE FROM clips WHERE id=?',k);throw e}
 return json({id:k})
}
const c=await one('SELECT c.*,a.blocked FROM clips c JOIN people a ON a.name=c.owner WHERE id=?',id)
check(c&&!c.blocked,'Video unavailable',404)
if(act==='clip'&&req.method==='DELETE'&&c.owner===user.name){await run('DELETE FROM clips WHERE id=?',id);await env.BUCKET.delete(id);return json({})}
check(post)
if(act==='publish'&&c.owner===user.name&&c.state==='draft'){
 await run("UPDATE clips SET state='pending',premium=?,created=? WHERE id=?",+(h('x-premium')==='1'),now(),id)
 return json({})
}
check(c.state==='published','Video unavailable',404)
if(act==='save'){await run('INSERT INTO marks(uid,id,saved) VALUES(?,?,1) ON CONFLICT(uid,id) DO UPDATE SET saved=1-saved',u,id);return json({})}
check(c.premium&&c.owner!==user.name,'Already available')
if(act==='ad'){
 const ad=await rewardAd()
 check(ad,'No sponsor available')
 await run('INSERT OR REPLACE INTO views VALUES(?,?,?,?)',u,id,ad.id,now())
 return json(JSON.parse(ad.v))
}
const evt=uid(),t=now(),charge=act==='unlock',cost=c.cost??(await prices()).cost
check(charge||act==='finish')
if(charge)check(+h('x-cost')===cost,'Price changed. Refresh.')
const event=charge?q('INSERT INTO events SELECT ?,?,0,NULL,? WHERE EXISTS(SELECT 1 FROM people WHERE uid=? AND coins>=?) AND NOT EXISTS(SELECT 1 FROM marks WHERE uid=? AND id=? AND unlocked=1)',evt,t,cost,u,cost,u,id):q('INSERT INTO events SELECT ?,?,a.rate,a.id,0 FROM views v JOIN ads a ON a.id=v.ad WHERE a.active=1 AND v.uid=? AND v.id=? AND v.start BETWEEN ? AND ? AND NOT EXISTS(SELECT 1 FROM marks WHERE uid=? AND id=? AND unlocked=1)',evt,t,u,id,t-300000,t-8000,u,id)
const result=await db.batch([event,q('UPDATE people SET coins=coins-? WHERE uid=? AND EXISTS(SELECT 1 FROM events WHERE id=?)',charge?cost:0,u,evt),q('INSERT INTO marks(uid,id,unlocked) SELECT ?,?,1 WHERE EXISTS(SELECT 1 FROM events WHERE id=?) ON CONFLICT(uid,id) DO UPDATE SET unlocked=1',u,id,evt)])
check(result[0].meta.changes,'Unable to unlock. Refresh and check your balance or sponsor time.')
return json({})
}
export default {async fetch(req,env,ctx){try{return await route(req,env,ctx)}catch(e){return Response.json({error:e.status?e.message:'Request failed. Please try again.'},{status:e.status||500})}}}
