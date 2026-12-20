const $=s=>document.querySelector(s),esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const path=location.pathname,login='/signin-with-chatgpt?return_to='+encodeURIComponent(path==='/'?'/account':path),logout='/signout-with-chatgpt?return_to=%2F'
let me={},feed={},timer,toast,active=0
const titles=['The Last Vow','Signal Lost','Thorn Queen','After Midnight','Summer Again','The Widow']
const genres=['Romance','Sci-fi','Fantasy','Thriller','Romance','Mystery']
const stories=['On the eve of her wedding, a stranger returns with a ring that belonged to her missing sister.','An astronaut receives a distress call in her own voice, dated tomorrow.','A crown takes root in the soil, and the queen must decide what to bury next.','A midnight call sends a stranger into a city where his reflection has a life of its own.','They promised each other one last summer. Neither of them booked a ticket home.','At a funeral without a body, one guest still has a key to the house.']
const beats=['“You came to my wedding.”|“I came to stop it.”|“Then tell me who sent the ring.”|“Look at the initials inside.”|“Those are my sister’s.”|“She’s still alive.”','Earth went silent at dawn.|Then a signal cut through.|It was my own voice.|“Turn the ship around.”|The message was dated tomorrow.|The fuel gauge read zero.','They crowned me at dusk.|By dawn the forest had died.|The crown was growing roots.|I buried it in the garden.|The ground whispered back.|“Now bury the king.”','“Meet me at midnight.”|Her number was disconnected.|The phone rang anyway.|“Don’t turn around.”|The window showed two faces.|Both of them were mine.','“One last summer?”|“You said that last year.”|“And you came back.”|He held out a train ticket.|“Where are we going?”|I took his hand. “Nowhere.”','The funeral was beautiful.|Only one thing was missing.|My husband’s body.|That night his key turned in the lock.|“Did they believe you?”|The inspector stepped out.']
const art=i=>`style="--x:-${(i%3+.5)*100/3}%;--y:-${i<3?25:75}%"`
function note(t){let o=$('output');o.hidden=false;o.textContent=t;clearTimeout(toast);toast=setTimeout(()=>o.hidden=true,5000)}
async function api(p,b,headers={},method=b===undefined?'GET':'POST'){
 const r=await fetch(p,{method,headers:{'X-Flicker':'web',...headers},body:b instanceof File?b:JSON.stringify(b)})
 const v=await r.json();if(!r.ok)throw Error(v.error);return v
}
const order=[1,0,3,2,4,5];function hero(i){
 active=i
 $('#heroart').setAttribute('style',art(i).split('"')[1])
 $('#heroart').classList.toggle('space',i===1);$('#genre').innerHTML=genres[i]+' <em>•</em> Drama <em>•</em> Story preview';
 $('#heroTitle').textContent=titles[i];$('#desc').textContent=stories[i]
 $('#dots').innerHTML=order.map(j=>`<button aria-label="${titles[j]}" data-hero="${j}" class="${j===i?'current':''}"></button>`).join('')
}
function modal(s){$('#inside').innerHTML=s;if(!$('dialog').open)$('dialog').showModal()}
function close(){clearInterval(timer);$('dialog').close();$('#inside').replaceChildren()}
$('#close').onclick=close;$('dialog').oncancel=close
function preview(i,sequence=false){
 close();modal(`<div class="preview"><div class="art ${i===1?'space':''}" ${art(i)}></div><div class="label">QICKET ORIGINAL PREVIEW</div><h2>${titles[i]}</h2><p id="beat"></p><button id="advance">Next scene</button></div>`)
 let k=0,lines=beats[i].split('|')
 function next(){if(k===lines.length)return preview(order[(order.indexOf(i)+1)%6],sequence);$('#beat').textContent=lines[k++];if(k===lines.length){if(!sequence)clearInterval(timer);$('#advance').textContent='Next story'}}
 next();timer=setInterval(next,3000);$('#advance').onclick=next
}
function sheet(title,body){document.title=title+' | Qicket';$('#main').innerHTML=`<section class="sheet"><h1>${title}</h1>${body}</section>`}
function join(){if(!me.signed)return `<p>Continue with ChatGPT to register, submit films and collect daily coins.</p><a class="button" target="_top" href="${login}">Sign in with ChatGPT</a>`
return `<form id="register"><h3>Choose your public username</h3><input name="name" required minlength="3" maxlength="24" placeholder="Your username"><small>Use letters, numbers and underscores. Read our <a href="/privacy">community guidelines</a>.</small><button>Create Qicket account</button></form>`}
const btn=(v,a,id)=>`<button data-act="${a}" data-id="${id}">${v}</button>`
function cards(list,own=false){return list.map(c=>`<article class="card">${!own&&!c.locked?'<video muted playsinline preload="metadata" class="filmCover" src="/media/'+esc(c.id)+'.mp4#t=1"></video>':''}<small>@${esc(c.owner)} · ${own?c.state:c.locked?c.cost+' coins':'Available'}</small><h3>${esc(c.title)}</h3>${c.feedback&&own?'<p>'+esc(c.feedback)+'</p>':''}<div class="actions">${btn(c.locked?'Unlock':'▶ Play','watch',c.id)}${own?((c.state==='draft'?btn('Submit','submit',c.id):'')+btn('Delete','delete',c.id)):me.owner?btn(c.saved?'Unsave':'Save','save',c.id):''}</div></article>`).join('')}
async function render(){
 me=await api('/me')
 $('#account').innerHTML=(me.admin?'<a href="/admin">Admin</a> &nbsp; ':'')+`<a class="button ghost" target="_top" href="${me.signed?'/account':login}">${me.owner?'@'+esc(me.owner):me.signed?'Register':'Sign in'}</a>`
 if(await newsroom())return; if(path==='/privacy')return sheet('Privacy & community',`<h3>What is stored</h3><p>Qicket uses your site sign-in ID to store your username, videos, activity, coins and sign-in sessions. Your username and approved films are visible publicly. Submitted films are available to the reviewer. Advertising enquiries include the details you submit. Sponsor images, videos and links can contact third-party websites. When enabled, Google AdSense and AdMob may use device identifiers, cookies and IP addresses for ad delivery, measurement and fraud prevention. <a href="https://policies.google.com/technologies/partner-sites">Google’s partner privacy information</a>.</p><h3>Creator guidelines</h3><p>Only upload original or licensed videos with permission from the people shown. No sexual exploitation, hate, targeted harassment, impersonation or deceptive advertising. We review submissions before release and may remove content or suspend accounts.</p><h3>Requests and deletion</h3><p>Delete individual films or your profile in My account. For a copyright, privacy or safety report, sign in and use the enquiry form. Include the title, creator and details so we can investigate.</p><a class="button" href="/advertise">Contact Qicket</a>`)
 if(path==='/advertise')return sheet('Partner with Qicket',`<p>Reach viewers who choose to watch an eight-second sponsor message to unlock a premium short. Tell us your audience, campaign dates and budget. We agree rates directly with partners and report completed unlocks. Sponsorship does not buy editorial coverage.</p>${me.signed?'<form id="enquire"><label>Company or name<input required name="company" maxlength="100"></label><label>Contact email<input required type="email" name="email" maxlength="180"></label><label>Campaign brief or support request<textarea rows="5" maxlength="1000" required name="brief"></textarea></label><button>Send enquiry</button></form>':'<a class="button" target="_top" href="'+login+'">Sign in to enquire</a>'}`)
 if(['/account','/upload','/connect'].includes(path)&&!me.owner)return sheet('Join Qicket',join())
 if(path==='/connect')return sheet('Connect Android',`<p>Signed in as @${esc(me.owner)}. Generate a code and paste it into the Qicket Android app on your own device. It expires in five minutes and works once. Never share it.</p><div class="card" id="code">${btn('Generate code','code','')}</div>`)
 if(path==='/upload')return sheet('Submit a short',`<p>Choose a vertical MP4 under 50 MB. H.264 video and AAC sound are recommended. Your work stays private while we review it.</p><form id="upload"><label>Film title<input name="title" required maxlength="80"></label><label>Video<input name="clip" type="file" required accept="video/mp4"></label><label>Access<select name="premium"><option value="0">Free for everyone</option><option value="1">Premium · coins or sponsor</option></select></label><label><span><input type="checkbox" required> I have the rights to publish this video.</span></label><button>Upload and submit</button></form><a href="/account">My submissions</a>`)
 feed=await api('/feed')
 if(path==='/account')return sheet('@'+esc(me.owner),`<div class="actions"><a class="button" href="/upload">Submit a short</a><a href="/connect">Connect Android</a><a target="_top" href="${logout}">Sign out</a></div><div class="card row"><b>${feed.coins} coins</b>${feed.claimed?'Claimed today':btn('Claim '+feed.reward+' coins','daily','')}</div><h3>My submissions</h3>${cards(feed.clips.filter(c=>c.owner===me.owner),true)||'<p>No submissions yet.</p>'}<h3>Saved</h3>${cards(feed.clips.filter(c=>c.saved))||'<p>Save releases to watch later.</p>'}<details><summary>Manage profile</summary>${btn('Delete account','erase','')}</details>`)
 const published=feed.clips.filter(c=>c.state==='published')
 if(!$('#feed'))return;
 if(catalog&&published.length){$('#main').prepend($('#releases'));$('#rail').textContent='Story previews'}
 $('#feed').innerHTML=cards(published)||'<p>Submissions are open for our first community releases. <a href="/upload">Submit your film</a>.</p>'
}
async function action(a,id){
 const c=feed.clips?.find(x=>x.id===id)
 if(a==='watch'){
 if(!c.locked)return startShort(`<video autoplay controls playsinline src="/media/${id}.mp4"></video><div class="inner"><h3>${esc(c.title)}</h3>By @${esc(c.owner)}</div>`)
 return modal(`<div class="inner"><h2>${esc(c.title)}</h2>${me.owner?'<p>'+feed.coins+' coins available · '+c.cost+' required</p><div class="actions">'+(!feed.claimed?btn('Claim '+feed.reward+' daily coins','daily',''):'')+(feed.coins>=c.cost?btn('Unlock for '+c.cost,'unlock',id):'')+(feed.ads?btn('View sponsor','ad',id):'')+'</div><small>Daily rewards reset at midnight UTC.</small>':join()}</div>`)
 }
 if(a==='code'){const {code}=await api('/code',{});$('#code').innerHTML='<code>'+code+'</code> <button id="copy">Copy</button>';$('#copy').onclick=()=>navigator.clipboard.writeText(code).then(()=>note('Copied'));return}
 if(a==='erase'){if(confirm('Permanently delete your account, videos and rewards?')){await api('/account',undefined,{},'DELETE');location.href=logout}return}
 if(a==='delete'){if(!confirm('Permanently delete this video?'))return;await api('/clip/'+id,undefined,{},'DELETE')}
 if(a==='submit')await api('/publish/'+id,{}, {'X-Premium':confirm('Use premium access? Cancel to submit as free.')?'1':'0'})
 if(a==='save')await api('/save/'+id,{})
 if(a==='daily')await api('/daily',{})
 if(a==='ad'){
 const ad=await api('/ad/'+id,{})
 modal(`<div class="inner"><small>${ad.demo?'SAMPLE':'SPONSORED'} · ${esc(ad.brand)}</small><h2>${esc(ad.headline)}</h2>${ad.image?'<img alt="" src="'+esc(ad.image)+'">':''}<p>${esc(ad.detail)}</p>${ad.url?'<a target="_blank" rel="noreferrer" href="'+esc(ad.url)+'">Visit website</a>':''}<div id="count">8 seconds</div></div>`)
 let left=8;timer=setInterval(()=>{if(document.hidden)return;$('#count').textContent=--left+' seconds';if(!left){clearInterval(timer);$('#count').innerHTML=btn('Unlock and watch','finish',id)}},1000);return
 }
 if(['unlock','finish'].includes(a))await api('/'+a+'/'+id,{}, {'X-Cost':String(c.cost)})
 close();await render();await mountAds();if(['unlock','finish'].includes(a))await action('watch',id)
}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return
if(b.dataset.hero)hero(+b.dataset.hero)
if(b.dataset.story)preview(+b.dataset.story);if(b.dataset.details)details(+b.dataset.details);if(b.dataset.lineup)preview(+b.dataset.lineup,true);if(b.dataset.filter){document.querySelectorAll('[data-filter]').forEach(el=>el.classList.toggle('chosen',b===el));posters(b.dataset.filter)}
if(b.dataset.act){b.disabled=true;action(b.dataset.act,b.dataset.id).catch(e=>{close();note(e.message)}).finally(()=>b.disabled=false)}})
document.onsubmit=async e=>{e.preventDefault();const f=e.target,v=Object.fromEntries(new FormData(f)),b=f.querySelector('button'),label=b.textContent;b.disabled=true;b.textContent='Please wait…'
try{if(f.id==='upload'){if(v.clip.size>50000000)throw Error('Choose an MP4 under 50 MB');const r=await api('/upload',v.clip,{'X-Title':encodeURIComponent(v.title)});await api('/publish/'+r.id,{}, {'X-Premium':v.premium});location.href='/account'}
else if(f.id==='register'){await api('/register',v);location.reload()}
else{if(path==='/corrections')v.brief='Correction request · '+v.brief;if(path==='/contact')v.brief='Newsroom · '+v.brief;await api('/enquire',v);f.innerHTML='<h3>Enquiry received</h3><p>Your message is in the Qicket team inbox.</p>'}
}catch(x){close();note(x.message)}finally{b.disabled=false;b.textContent=label}}
const home=path==='/',catalog=path==='/watch',guide=path==='/guide'
const artwork=i=>`<div class="art ${i===1?'space':''}" ${art(i)}></div>`
function posters(filter='All'){
 $('#posters').innerHTML=[0,3,2,4,5,1].filter(i=>filter==='All'||genres[i]===filter).map(i=>`<button class="poster" data-details="${i}">${artwork(i)}<b>${titles[i]}</b><span>${genres[i]} · Preview</span></button>`).join('')
}
function details(i){
 close()
 modal(`<div class="feature">${artwork(i)}</div><div class="inner"><div class="label">QICKET ORIGINALS</div><h2>${titles[i]}</h2><small>${genres[i]} · Illustrated preview</small><p>${stories[i]}</p><button data-story="${i}">Watch preview</button></div>`)
}
function search(){
 close();modal('<div class="inner"><h2>Search Qicket</h2><input aria-label="Search" type="search" id="term" placeholder="News, show, genre or creator"><div id="matches"></div></div>')
 const field=$('#term')
 field.oninput=()=>{let text=field.value.toLowerCase().trim()
 const items=order.filter(i=>(titles[i]+' '+genres[i]).toLowerCase().includes(text)).map(i=>`<button class="match" data-details="${i}">${artwork(i)}<div>${titles[i]}<small>${genres[i]} · Preview</small></div></button>`).join('')
 const shorts=cards((feed.clips||[]).filter(c=>c.state==='published'&&(c.title+' '+c.owner).toLowerCase().includes(text)))
 const articles=allNews.filter(n=>(n.title+' '+n.category+' '+n.summary).toLowerCase().includes(text)).map(n=>newsLink(n)).join('');$('#matches').innerHTML=(articles+items+shorts)||'<p>No matches. Try a title or genre.</p>'}
 field.oninput();field.focus()
}
$('#search').onclick=search
document.querySelectorAll('nav a').forEach(a=>{if(a.dataset.route===path)a.setAttribute('aria-current','page')})
if(home||catalog||guide){
 document.body.className=home?'home':guide?'guide':'catalog'
 hero(1)
 $('#play').onclick=()=>preview(active)
 $('#details').onclick=()=>details(active)
 let shift=n=>hero(order[(order.indexOf(active)+n+order.length)%order.length])
 $('#forward').onclick=()=>shift(1);$('#back').onclick=()=>shift(-1)
 let touch
 $('.hero').ontouchstart=e=>touch=e.touches[0].clientX
 $('.hero').ontouchend=e=>{let diff=e.changedTouches[0].clientX-touch;if(Math.abs(diff)>65)shift(diff<0?1:-1)}
 if(catalog){document.title='Short videos | Qicket';$('#rail').textContent='Short videos';$('.shelf .row').insertAdjacentHTML('afterend',`<div class="filters">${['All',...new Set(genres)].map(g=>`<button class="${g==='All'?'chosen':''}" data-filter="${g}">${g}</button>`).join('')}</div>`)}
 posters()
 if(guide)document.title='TV Guide | Qicket'
 const slots=order.slice(0,guide?6:3).map((i,n)=>`<button class="slot" data-lineup="${i}"><time>${String(Math.floor(n*18/60)).padStart(2,'0')}:${String(n*18%60).padStart(2,'0')}</time>${artwork(i)}<div><b>${titles[i]}</b><small>${genres[i]} · 18 sec</small></div><span>▶</span></button>`).join('')
 $('#schedule').innerHTML=`<div class="row"><h2>${guide?'TV Guide':'Preview lineup'}</h2>${guide?'<button data-lineup="1">Play all previews</button>':'<a href="/guide">Full guide</a>'}</div><p>${guide?'On demand · 1 min 48 sec. Times show where each preview starts in the loop.':'Start anywhere in this continuous loop of illustrated previews.'}</p><div class="slots">${slots}</div>`
 if(guide)$('#main').prepend($('#schedule')); if(catalog){$('.hero').style.display='flex';$('#main').insertBefore($('.hero'),$('.shelf'))}
}else $('#main').innerHTML=''
let inventoryData={},lastSpot=0
function startShort(film){
 const spot=inventoryData.slots?.video
 if(!spot?.video||Date.now()-lastSpot<120000)return modal(film)
 lastSpot=Date.now()
 modal('<video controls playsinline autoplay muted src="'+esc(spot.video)+'"></video><div class="inner"><small>'+(spot.demo?'Sample':'Advertisement')+' · '+esc(spot.brand)+'</small><button id="skipSpot">Skip ad</button></div>')
 const el=$('#inside video')
 function resume(){if(el.isConnected&&$('dialog').open)modal(film)}
 el.onended=el.onerror=$('#skipSpot').onclick=resume
}
async function mountAds(){
 if(!$('.pressMast,.sectionPage,.report')&&!catalog)return
 const s=inventoryData=await fetch('/placements').then(r=>r.json()).catch(()=>({}))
 document.querySelectorAll('.placement').forEach(el=>el.remove())
 function insert(k,node,where){
 if(!node||s.disabled?.includes(k))return
 const a=s.slots?.[k],unit=s.googleWeb&&s.units?.[k]
 if(!a&&!unit)return
 const box=document.createElement('aside')
 box.className='placement placement-'+k
 node.insertAdjacentElement(where,box)
 const label=document.createElement('small')
 label.textContent=a?.house?'Qicket promotion':a?.demo?'Sample advertisement':k==='feature'?'Sponsored feature':'Advertisement'
 box.append(label)
 if(a){
 const link=document.createElement(a.url?'a':'div')
 if(a.url){link.href=a.url;link.rel='sponsored noopener noreferrer';if(!a.house)link.target='_blank'}
 link.innerHTML=(a.image?'<img loading="lazy" alt="" src="'+esc(a.image)+'">':'')+'<span><b>'+esc(a.brand)+'</b><strong>'+esc(a.headline)+'</strong>'+esc(a.detail)+'</span>'+(a.url?'<em>'+(a.house?'Advertise':'Learn more')+' ↗</em>':'')
 box.append(link)
 }else{
 if(!$('#googleNetwork')){
 const js=document.createElement('script')
 js.id='googleNetwork';js.async=true;js.crossOrigin='anonymous'
 js.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client='+s.client
 document.head.append(js)
 }
 const ad=document.createElement('ins')
 ad.className='adsbygoogle';ad.style.display='block'
 Object.assign(ad.dataset,{adClient:s.client,adSlot:unit,adFormat:'auto',fullWidthResponsive:'true'})
 box.append(ad)
 try{(window.adsbygoogle=window.adsbygoogle||[]).push({})}catch{}
 }
 }
 insert('banner',$('.pressMast,.sectionPage h1')||(catalog?$('#releases h2')?.parentElement:null),'afterend')
 insert('inline',$('.newsFront,.sectionLead,.storybody p:nth-of-type(3)'),'afterend')
 insert('sidebar',$('.wireSide,.report'),'beforeend')
 if(home||path==='/news'||path==='/business')insert('feature',$('.dispatches,.newsTiles'),'afterend')
}
render().then(mountAds).catch(e=>note(e.message))

