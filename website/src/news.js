let allNews=[]
const channels={'/politics':'Politics','/business':'Business','/general-news':'General News','/news':'All news'}
const intros={'/politics':'The decisions, institutions and elections shaping international relations.','/business':'Trade, technology and the changing ways people earn, spend and save.','/general-news':'Culture, communities, science and the environment across borders.','/news':'Politics, business and general news from around the world.'}
const when=s=>new Date(s+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})
const artworkLabels=['Container ship at sea','International flags','An island coastline','A mobile phone in a city','Earth from orbit','Central bank','Farmland and wind energy','Press microphones','Fishing boats','Flight above the clouds']
function picture(n){return `<div class="pic p${n.art}" role="img" aria-label="Illustration — ${artworkLabels[n.art]}"></div>`}
function credit(n){return `<div class="credit"><strong>${esc(n.category)}</strong><time datetime="${n.date}">${when(n.date)}</time></div>`}
function newsLink(n,mode='compact'){return `<a href="/story/${n.id}" class="item ${mode}">${picture(n)}<div>${credit(n)}<h3>${esc(n.title)}</h3>${mode==='compact'?'':'<p>'+esc(n.summary)+'</p>'}</div></a>`}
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
 '/editorial':['Editorial standards',`<h3>Sources and dates</h3><p>Our automated feed checks selected international sources every morning. We include releases that can be read in full here. Government statements reflect the issuing organisation’s perspective. Dates refer to publication or a source update. If a feed is delayed, we keep earlier articles with their original dates. Images are illustrative. Forecasts are identified as projections. An older report describes the information available at that time.</p><h3>News and entertainment</h3><p>News articles, fictional story previews and creator submissions have separate sections. Launch articles were written with AI assistance using the cited sources. News artwork is illustrative and does not document the events described.</p><h3>Commercial relationships</h3><p>Sponsored messages are labeled. Advertisers can promote their brands through short video unlocks. They cannot buy a news headline or a favourable review.</p><h3>Corrections</h3><p>If a fact is wrong, send the article link and supporting material. Our policy is to check the source, amend errors and explain substantive corrections in the article.</p><a href="/corrections" class="button">Report an error</a>`],
 '/terms':['Terms of use',`<h3>Using Qicket</h3><p>You can read public news and watch free releases without an account. Sign in to upload films, save titles or collect rewards. Keep your sign-in codes private and do not impersonate other users.</p><h3>Publishing your work</h3><p>Only upload material you have the right to share. By submitting a video, you allow Qicket to store it, review it and show it on our service if approved. You retain ownership of your work. You can remove your uploads in My account.</p><h3>Viewing and rewards</h3><p>Coins are viewing credits with no cash value. The cost is shown before you unlock a film. Access lasts while the film remains available. Sponsor links open third-party sites.</p><h3>Safety</h3><p>We can restrict accounts or remove content that breaks our <a href="/privacy">community guidelines</a>. Please <a href="/contact">contact us</a> about abuse, copyright concerns or an account decision.</p>`]}
 if(Object.hasOwn(pages,path)){sheet(...pages[path]);return true}
 if(path==='/contact'||path==='/corrections'){contact(path==='/corrections');return true}
 allNews=await api('/news.json').catch(()=>[])
 if(path.startsWith('/story/')){
 const n=allNews.find(x=>x.id===path.split('/')[2])
 if(!n){sheet('Story unavailable','<a href="/news">Browse all news</a>');return true}

 document.title=n.title+' | Qicket'
 $('#main').innerHTML=`<article class="report">${credit(n)}<div class="byline">${esc(n.publisher||"Qicket")} · ${Math.max(1,Math.ceil(n.body.split(/\s+/).length/210))} min read</div><h1>${esc(n.title)}</h1><p class="summary">${esc(n.summary)}</p>${picture(n)}<small>AI-generated editorial illustration · ${artworkLabels[n.art]}</small><div class="storybody">${n.body.split(/\n+/).map(v=>'<p>'+esc(v)+'</p>').join('')}<div class="source">${esc(n.credit||"Source")} · ${esc(new URL(n.source).hostname)}</div><div class="row"><a href="/news">All news</a><a href="/corrections">Report an error</a></div></div></article>`
 return true
 }
 if(Object.hasOwn(channels,path)){
 const cat=channels[path],list=allNews.filter(n=>path==='/news'||n.category===cat)
 document.title=cat+' | Qicket'
 $('#main').innerHTML=`<section class="wrap sectionPage"><h1>${cat}</h1><p>${intros[path]}</p>${list.map(n=>newsLink(n,'wide')).join('')||'<p>No stories available.</p>'}</section>`
 return true
 }
 if(home&&allNews.length){
 const picked=[allNews.find(a=>a.date===allNews[0].date&&a.title.length<106)||allNews[0]]
 for(const category of ['Politics','Business','General News']){
 if(!picked.some(a=>a.category===category)){
 const item=allNews.find(a=>a.category===category&&a.title.length<104&&!picked.some(b=>b.art===a.art))||allNews.find(a=>a.category===category)
 if(item)picked.push(item)
 }}
 for(const a of [...allNews.filter(x=>!picked.some(y=>x.art===y.art)),...allNews])if(picked.length<4&&!picked.includes(a))picked.push(a)
 $('#desk').innerHTML=`<div class="row"><h2>World headlines</h2><a href="/news">All news</a></div><div class="bulletin">${newsLink(picked[0],'lead')}<div class="briefs">${picked.slice(1,4).map(n=>newsLink(n)).join('')}</div></div>`
 }
 return false
}

