let allNews=[]
const channels={'/politics':'Politics','/business':'Business','/general-news':'General News','/news':'All news'}
const intros={'/politics':'The decisions, institutions and elections shaping international relations.','/business':'Trade, technology and the changing ways people earn, spend and save.','/general-news':'Culture, communities, science and the environment across borders.','/news':'Politics, business and general news from around the world.'}
const when=s=>new Date(s+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})
const artworkLabels=['Container ship at sea','International flags','An island coastline','A mobile phone in a city','Earth from orbit','Central bank','Farmland and wind energy','Press microphones','Fishing boats','Flight above the clouds']
function picture(n){return `<div class="pic p${n.art}" role="img" aria-label="Illustration — ${artworkLabels[n.art]}"></div>`}
function credit(n){return '<div class="credit"><strong>'+esc(n.category)+'</strong><time datetime="'+n.date+'">'+when(n.date)+'</time></div>'}
function stamp(n){return '<div class="wireTag"><time>'+when(n.date)+'</time><span>'+esc(n.via?'Based on '+n.via:n.publisher||'Qicket')+'</span></div>'}
function pressCard(n,cls='dispatch'){return '<a class="'+cls+'" href="/story/'+n.id+'">'+picture(n)+'<div><h3>'+esc(n.title)+'</h3>'+stamp(n)+'</div></a>'}
function newsLink(n,mode='compact'){return `<a href="/story/${n.id}" class="item ${mode}">${picture(n)}<div>${credit(n)}<h3>${esc(n.title)}</h3>${mode==='compact'||mode==='tile'?'':'<p>'+esc(n.summary)+'</p>'}</div></a>`}
function contact(correction){
 const title=correction?'Request a correction':'Contact the newsroom'
 const copy=correction?'Tell us which article or video you mean. Include its link, the passage you believe is wrong and a source that helps us check it.':'Send a news tip, ask a question or report a problem with a video. Include the details we need to follow up. Please leave out confidential material and private information about others.'
 sheet(title,`<p>${copy}</p>${me.signed?`<form id="enquire"><label>Your name or organisation<input name="company" required maxlength="100"></label><label>Reply email<input type="email" name="email" required maxlength="180"></label><label>${correction?'Correction request':'Message'}<textarea name="brief" required maxlength="940" rows="6"></textarea></label><button>Send to Qicket</button></form>`:`<a class="button" href="${login}" target="_top">Sign in to send a message</a>`}<p>For sponsorship proposals, visit <a href="/advertise">Advertise with us</a>.</p>`)
}
async function newsroom(){
 $('#today').textContent=new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'})
 $('#rights').textContent='© '+new Date().getFullYear()+' Qicket. All rights reserved.'
 const pages={
 '/about':['About Qicket',`<p>Qicket brings international news and independent short films to the same screen. Read about a decision at the United Nations, follow a shift in world trade or discover a story told in under a minute.</p><h3>Our newsroom</h3><p>Our politics, business and general news sections focus on what happened, who is affected and where the evidence comes from. We publish selected official releases in full alongside Qicket articles. Statements reflect the views of the issuing organisations.</p><h3>Our screen</h3><p>Creators can submit films for review. Viewers can watch free releases or unlock premium shorts with daily coins or a sponsor message. News articles are free to read.</p><div class="actions"><a class="button" href="/news">Read the news</a><a class="button ghost" href="/watch">Watch shorts</a></div>`],
 '/editorial':['Editorial standards',`<h3>Sources and dates</h3><p>Our automated feed checks selected international sources daily. Briefings labelled “Based on” are AI-assisted Qicket summaries of reporting by the named publisher. They are independent of the publisher. We include releases that can be read in full here. Government statements reflect the issuing organisation’s perspective. Dates refer to publication or a source update. If a feed is delayed, we keep earlier articles with their original dates. Images are illustrative. Forecasts are identified as projections. An older report describes the information available at that time.</p><h3>News and entertainment</h3><p>News articles, fictional story previews and creator submissions have separate sections. Launch articles were written with AI assistance using the cited sources. News artwork is illustrative and does not document the events described.</p><h3>Commercial relationships</h3><p>Sponsored messages are labeled. Advertisers can promote their brands through short video unlocks. They cannot buy a news headline or a favourable review.</p><h3>Corrections</h3><p>If a fact is wrong, send the article link and supporting material. Our policy is to check the source, amend errors and explain substantive corrections in the article.</p><a href="/corrections" class="button">Report an error</a>`],
 '/terms':['Terms of use',`<h3>Using Qicket</h3><p>You can read public news and watch free releases without an account. Sign in to upload films, save titles or collect rewards. Keep your sign-in codes private and do not impersonate other users.</p><h3>Publishing your work</h3><p>Only upload material you have the right to share. By submitting a video, you allow Qicket to store it, review it and show it on our service if approved. You retain ownership of your work. You can remove your uploads in My account.</p><h3>Viewing and rewards</h3><p>Coins are viewing credits with no cash value. The cost is shown before you unlock a film. Access lasts while the film remains available. Sponsor links open third-party sites.</p><h3>Safety</h3><p>We can restrict accounts or remove content that breaks our <a href="/privacy">community guidelines</a>. Please <a href="/contact">contact us</a> about abuse, copyright concerns or an account decision.</p>`]}
 if(Object.hasOwn(pages,path)){sheet(...pages[path]);return true}
 if(path==='/contact'||path==='/corrections'){contact(path==='/corrections');return true}
 allNews=(await api('/news.json').catch(()=>[])).sort((a,b)=>b.date.localeCompare(a.date)||(b.changed||0)-(a.changed||0))
 if(home||path==='/news'||path.startsWith('/story/')||Object.hasOwn(channels,path))document.body.classList.add('worldEdition')
 if(path.startsWith('/story/')){
 const n=allNews.find(x=>x.id===path.split('/')[2])
 if(!n){sheet('Story unavailable','<a href="/news">Browse all news</a>');return true}

 document.title=n.title+' | Qicket'
 $('#main').innerHTML=`<article class="report">${credit(n)}<div class="byline">${esc(n.publisher||"Qicket")} · ${Math.max(1,Math.ceil(n.body.split(/\s+/).length/210))} min read</div><h1>${esc(n.title)}</h1><p class="summary">${esc(n.summary)}</p>${picture(n)}<small>AI-generated editorial illustration · ${artworkLabels[n.art]}</small><div class="storybody">${n.body.split(/\n+/).map(v=>'<p>'+esc(v)+'</p>').join('')}<div class="source">${esc(n.credit||"Source")} · ${esc(new URL(n.source).hostname)}</div><div class="row"><a href="/news">All news</a><a href="/corrections">Report an error</a></div></div></article>`
 if(n.via||n.publisher==='Global Voices'){
 const original=document.createElement('a')
 original.href=n.source;original.target='_blank';original.rel='noopener noreferrer';original.textContent='Original reporting ↗'
 $('.source').append(' · ',original)
 }
 enhanceReader(n)
 return true
 }
 if(path==='/news'&&allNews.length){
 document.title='News | Qicket'
 $('#main').innerHTML='<section class="wrap" id="desk">'+frontPage(allNews)+'</section>'
 return true
 }
 if(Object.hasOwn(channels,path)){
 const cat=channels[path],list=allNews.filter(n=>path==='/news'||n.category===cat)
 document.title=cat+' | Qicket'
 $('#main').innerHTML=`<section class="wrap sectionPage"><h1>${cat}</h1><p>${intros[path]}</p>${list.length?newsLink(list[0],'sectionLead')+storyGrid(list.slice(1)):'<p>No stories available.</p>'}</section>`
 return true
 }
 if(home){
 $('#desk').innerHTML=allNews.length?frontPage(allNews):'<h1>World news</h1><p>Headlines are unavailable. <a href="/news">Try again</a></p>'
 }
 return false
}
function storyGrid(list){
 return '<div class="newsTiles">'+list.map(n=>newsLink(n,'tile')).join('')+'</div>'
}
function frontPage(list){
 const [lead,...rest]=list
 const top=rest.slice(0,2)
 const next=rest.slice(2,6)
 const lower=rest.slice(6)
 const seen=new Set()
 const topics=Object.entries(channels).filter(([url])=>url!='/news').map(([url,category])=>{
 const items=lower.filter(n=>n.category===category)
 if(!items.length)return ''
 return '<section><h2><a href="'+url+'">'+category+' <span>›</span></a></h2>'+items.map(n=>{
 const art=!seen.has(n.art)&&n===items[0]
 if(art)seen.add(n.art)
 return art?pressCard(n):'<a class="topicLink" href="/story/'+n.id+'"><div>'+esc(n.title)+stamp(n)+'</div></a>'
 }).join('')+'</section>'
 }).join('')
 const sources=[...new Set(list.map(n=>n.via||n.publisher||'Qicket'))]
 const sourcebar='<section class="sourceDesk"><h2>Browse by source</h2><div class="wireButtons">'+sources.map((name,i)=>'<button data-source="'+i+'" aria-pressed="false">'+esc(name)+'</button>').join('')+'</div><div id="wireList" aria-live="polite"></div></section>'
 return '<div class="pressMast"><h1>NEWS</h1><span>World edition</span><a href="#sources">Sources ↓</a></div>'+
 '<div class="newsFront"><a class="coverStory" href="/story/'+lead.id+'"><div><h2>'+esc(lead.title)+'</h2><p>'+esc(lead.summary)+'</p>'+stamp(lead)+'</div>'+picture(lead)+'</a>'+
 '<aside class="wireSide">'+top.map(n=>pressCard(n,'wireMini')).join('')+'</aside></div>'+
 '<div class="dispatches">'+next.map(n=>pressCard(n)).join('')+'</div>'+
 '<div id="sources">'+sourcebar+'</div>'+(topics?'<div class="topicGrid">'+topics+'</div>':'')
}
document.addEventListener('click',e=>{
 const button=e.target.closest('button[data-source]')
 if(!button)return
 const active=button.getAttribute('aria-pressed')!=='true'
 document.querySelectorAll('button[data-source]').forEach(b=>b.setAttribute('aria-pressed',String(b===button&&active)))
 $('#wireList').innerHTML=active?allNews.filter(n=>(n.via||n.publisher||'Qicket')===button.textContent).map(n=>newsLink(n,'compact')).join(''):''
})
function minutes(n){return Math.max(1,Math.ceil(n.body.split(/\s+/).length/210))}
function enhanceReader(n){
 const report=$('.report')
 report.insertAdjacentHTML('afterbegin','<div class="readerNav"><a href="/news">← All news</a><button id="fontSize" aria-pressed="false">Larger text</button><button id="copyLink">Copy link</button></div>')
 $('#fontSize').onclick=e=>{
 const large=report.classList.toggle('largeText')
 e.currentTarget.setAttribute('aria-pressed',String(large))
 e.currentTarget.textContent=large?'Standard text':'Larger text'
 }
 $('#copyLink').onclick=async()=>{
 try{await navigator.clipboard.writeText(location.origin+location.pathname);$('#copyLink').textContent='Link copied'}
 catch{window.prompt('Copy this article link',location.origin+location.pathname)}
 }
 const related=allNews.filter(r=>r.category===n.category&&r.id!==n.id).slice(0,3)
 if(related.length)report.insertAdjacentHTML('afterend','<section class="wrap further"><h2>More in '+esc(n.category)+'</h2>'+storyGrid(related)+'</section>')
}
