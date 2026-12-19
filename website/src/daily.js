// Only these fixed public sources may populate the read-through cache.
// No visitor-supplied links, article text or time overrides are accepted.
const desks=['Politics','Business','General News']
const wires=[
 [0,'UK Foreign Office','https://www.gov.uk/search/news-and-communications.atom?organisations%5B%5D=foreign-commonwealth-development-office'],
 [1,'US Federal Reserve','https://www.federalreserve.gov/feeds/press_all.xml'],
 [1,'UK Government','https://www.gov.uk/search/news-and-communications.atom?topics%5B%5D=world'],
 [2,'Global Voices','https://globalvoices.org/feed/'],
 [2,'NASA','https://www.nasa.gov/feed/'],
]
function plain(v=''){
 return v.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1')
 .replace(/&(#x[a-f0-9]+|#\d+|amp|lt|gt|apos|quot|nbsp|rsquo|lsquo|mdash|ndash);/gi,(_,x)=>x[0]==='#'?String.fromCodePoint(Math.min(1114111,x[1]==='x'?parseInt(x.slice(2),16):Number(x.slice(1)))||32):({amp:'&',lt:'<',gt:'>',apos:"'",quot:'"',nbsp:' ',rsquo:'’',lsquo:'‘',mdash:'—',ndash:'–'})[x]||' ')
 .replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim()
}
function parseWire(xml,wire,t){
 const [desk,publisher,endpoint]=wire
 const articles=[]
 for(const row of xml.split(/<(?:item|entry)(?:\s[^>]*)?>/i).slice(1,36)){
 try{
 const field=k=>plain(row.match(new RegExp('<'+k+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+k+'>','i'))?.[1])
 let title=field('title').replace(/^Press release - /,'').replace(/^Security Council LIVE:/i,'Security Council coverage:')
 const url=new URL(plain(row.match(/<link\s[^>]*?href="([^"]+)"/i)?.[1]||field('link')))
 if(url.protocol!=='https:'||url.username||url.password||url.port)continue
 if(url.hostname!==new URL(endpoint).hostname&&!(publisher==='NASA'&&url.hostname.endsWith('.nasa.gov')))continue
 url.pathname=url.pathname.replace(/^\/feed\/view\//,'/').replace(/\/{2,}/g,'/')
 url.hash=''
 const changed=Date.parse(field('pubDate')||field('published')||field('updated')||field('dc:date'))
 if(!Number.isFinite(changed)||changed>t||changed<t-14*86400000||title.length<14||title.length>150||url.href.length>650)continue
 if(publisher==='UK Government'&&!/\b(?:trade|deal|tariffs?|investment|billion|million|jobs|economic|business|exports?|imports?|economy|funding|growth)\b/i.test(title))continue
 if(publisher==='NASA'&&/performance data|partnerships released|TWTR|solicitation|procurement|request for|APOD:|media advis|weekly update/i.test(title))continue
 if(/live now|live updates|^live:|change of his majesty|enforcement action|technical annex|^decisions taken|^monetary policy decisions$|invites comment|recruitment/i.test(title))continue
 const business=publisher==='European Parliament'&&/funding|trade|tariff|shopping|investment|economy|jobs|digital market/i.test(title)
 const category=/portrait|museum|artwork/i.test(title)?desks[2]:desks[desk]
 const art=category==='Politics'?1:category==='Business'?(/digital|bank|wage|interest|currency/i.test(title)?3:0):publisher==='NASA'?3:2
 const summary=publisher+' · '+(publisher==='UN News'?'News report':publisher==='NASA'?'Science and exploration':'Official release')
 articles.push({encoded:row.match(/<content:encoded>([\s\S]*?)<\/content:encoded>/i)?.[1],publisher,title,category,art,date:new Date(changed).toISOString().slice(0,10),changed,source:url.href,summary,active:true,syndicated:true,body:''})
 }catch{}
 }
 return articles.sort((a,b)=>b.changed-a.changed).slice(0,4)
}
async function getWire(w,t){
 const res=await fetch(w[2],{headers:{'User-Agent':'QicketNewsReader/1.0',Accept:'application/rss+xml, application/atom+xml, application/xml, text/xml'},redirect:'manual',signal:AbortSignal.timeout(w[1]==='Global Voices'?24000:10000)})
 if(!res.ok||Number(res.headers.get('content-length'))>1200000)throw Error('Feed HTTP '+res.status)
 const reader=res.body.getReader(),decoder=new TextDecoder()
 let s='',n=0
 for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>1200000){await reader.cancel();throw Error('large')}s+=decoder.decode(value,{stream:true})}
 return (await Promise.allSettled(parseWire(s+decoder.decode(),w,t).map(full))).map(r=>r.value).filter(Boolean)
}
const dailyKey='international:reader-v4'
async function cachedNews(one){return JSON.parse((await one('SELECT v FROM config WHERE k=?',dailyKey))?.v||'{"items":[],"checked":0,"next":0}')}
function statusOf(s){
 return {lastCheck:s.checked?new Date(s.checked).toISOString():null,nextCheck:s.next?new Date(s.next).toISOString():null,sources:s.sources||[],sections:desks.map(category=>{const arr=s.items.filter(x=>x.category===category);return {category,latest:arr[0]?.date||null,count:arr.length}})}
}
async function refreshNews(one,run,lockKey='international:lock'){
 const prior=await cachedNews(one),t=Date.now()
 if(!prior.items.length){const previous=await one('SELECT v FROM config WHERE k=?','international:reader-v3');if(previous)prior.items=JSON.parse(previous.v).items||[]}
 if(t<prior.next)return prior
 const claim=await run("INSERT INTO config(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v WHERE CAST(config.v AS INTEGER)<?",lockKey,String(t+45000),t)
 if(!claim.meta.changes)return await cachedNews(one)
 const settled=await Promise.allSettled(wires.map(w=>getWire(w,t)))
 for(const [i,result] of settled.entries()){if(result.status==='rejected')console.warn('source',i,result.reason?.name,String(result.reason?.message).slice(0,160))}
 const sources=settled.map((r,i)=>({publisher:wires[i][1],section:desks[wires[i][0]],results:r.value?.length||0,state:r.status==='rejected'?(/^Feed HTTP/.test(r.reason?.message)?r.reason.message:r.reason.name==='TimeoutError'?'Timed out':r.reason.message==='large'?'Oversize':r.reason.name==='TypeError'?'Connection failed':'Unavailable'):r.value?.length?'OK':'No recent entries'}))
 const candidates=settled.flatMap(r=>r.value||[]).sort((a,b)=>b.changed-a.changed)
 const seen=new Set(),items=[]
 for(const category of desks){
 const rows=candidates.filter(x=>x.category===category),counts=new Map()
 for(const a of [...rows,...prior.items.filter(x=>x.category===category)]){
 const name=a.title.toLowerCase().replace(/[\s\p{P}]+/gu,'')
 if(seen.has(name)||seen.has(a.source)||items.filter(x=>x.category===category).length>=10)continue
 if(!a.id&&(counts.get(a.publisher)||0)>=3)continue
 if(!a.id){
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(a.source))
 a.id='wire-'+Array.from(new Uint8Array(digest).slice(0,12),x=>x.toString(16).padStart(2,'0')).join('')
 }
 seen.add(name);seen.add(a.source);items.push(a);counts.set(a.publisher,(counts.get(a.publisher)||0)+1)
 }
 }
 const six=21600000,offset=16200000
 const boundary=(Math.floor((t-offset)/six)+1)*six+offset
 const complete=desks.every(k=>candidates.some(a=>a.category===k))
 const state={checked:t,next:Math.min(boundary,t+(complete?six:900000)),sources,items:items.sort((a,b)=>b.changed-a.changed)}
 await run('INSERT OR REPLACE INTO config(k,v) VALUES(?,?)',dailyKey,JSON.stringify(state))
 return state
}



async function full(a){
 const u=new URL(a.source),uk=u.hostname==='www.gov.uk',space=a.publisher==='NASA'
 let html=a.encoded
 delete a.encoded
 const gv=a.publisher==='Global Voices'
 if(gv){
 if(!html||/republished|reprinted|originally (?:appeared|published (?:by|in))|with (?:kind )?permission|used by permission|first published|content partner|all rights reserved|syndicated from/i.test(html))return
 const [article,footer]=html.split(/<div class=['"]gv-rss-footer['"]>/)
 const author=plain(footer).replace(/ ,/g,',').replace(/\]\]>$/,'').trim()
 if(!author.startsWith('Written by')||author.length>350)return
 a.credit=author+' · Global Voices · Text adapted for layout, media omitted · CC BY 3.0 https://creativecommons.org/licenses/by/3.0/ · '+a.source
 a.art=/online|digital|data cent|media|internet|tech/i.test(a.title)?3:/politic|rights|election|protest/i.test(a.title)?7:1
 html=article.replace(/<div [^>]*class="wp-caption[^"]*"[^>]*>[\s\S]*?<\/div>/gi,'').replace(/<p [^>]*(?:originally-published|wp-caption-text)[^>]*>[\s\S]*?<\/p>/gi,'')
 }
 if(!space&&!gv){
 if(uk?!/^\/government\/(news|speeches)\//.test(u.pathname):!/^\/newsevents\/pressreleases\/\w+\.htm$/.test(u.pathname))return
 const r=await fetch(uk?u.origin+'/api/content'+u.pathname:u.href,{redirect:'manual',signal:AbortSignal.timeout(9000)})
 if(!r.ok)return
 html=uk?(await r.json()).details.body:(await r.text()).split('col-xs-12 col-sm-4 col-md-4 hidden-sm">').pop().split(/panel-attachments|<div class="col-xs-12 col-sm-4|For media inquiries/i)[0]
 if(!uk&&(!html.includes('col-xs-12 col-sm-8')||html.includes('<html')))return
 }
 if(!html||/all rights reserved|third.party copyright|©|<table\b|copyright (?!crown)/i.test(html))return
 const blocks=[]
 for(const m of html.replace(/<figure\b[\s\S]*?<\/figure>/gi,'').matchAll(/<(p|li|h[234])\b[^>]*>([\s\S]*?)<\/\1>/gi)){
 const p=plain(m[2].replace(/<\/?(?:a|em|strong|span|b|i)\b[^>]*>/gi,'')).replace(/\s+([.,;:!?])/g,'$1')
 if(!p||/^(?:https?:|For media inquiries|Media contact|Skip to|Read more|Learn more|Image credit|Share this|Follow NASA|Back to top|[-– ]*end[-– ]*$)/i.test(p))continue
 blocks.push(p)
 }
 const body=blocks.join('\n\n')
 if(blocks.length<2||body.length<400||body.length>24000||/\[email.protected\]/i.test(body))return
 if(!gv)a.credit=uk?'Contains public sector information licensed under the Open Government Licence v3.0.':space?'Text courtesy of NASA':'Board of Governors of the Federal Reserve System'
 if(!gv)a.art=/quantum|communication/i.test(a.title)?3:/fish|quota/i.test(a.title)?8:/flight|aviation|aircraft|airline/i.test(a.title)?9:space?4:/farm|energy|agri|food/i.test(a.title)?6:/digital|cyber|online/i.test(a.title)?3:/reserve|bank|monetary/i.test(a.title)?5:/statement|speech|says|minister/i.test(a.title)?7:a.art
 if(blocks[0].length<280&&blocks[0].length>55&&blocks.length>2)a.summary=blocks.shift()
 a.body=blocks.join('\n\n')
 return a
}
