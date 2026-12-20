// Only this production workflow can publish browser assets. Never evaluate uploaded code in the worker.
const issuer='https://token.actions.githubusercontent.com'
const audience='https://flicker-shorts.vincent-kafu-2671.chatgpt.site/_publish'
const releaseKey='qicket:web:v1'
const decode64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0))
const encoded=s=>new TextEncoder().encode(s)
async function githubIdentity(req){
 const token=req.headers.get('x-qicket-oidc')||''
 check(token.length<12000&&/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token),'GitHub identity required',401)
 const [head,body,sig]=token.split('.')
 const unpack=s=>JSON.parse(new TextDecoder().decode(decode64(s)))
 const header=unpack(head),c=unpack(body),t=Date.now()/1000
 check(header.alg==='RS256'&&c.iss===issuer&&c.aud===audience&&c.exp>t&&c.nbf<=t+30&&c.iat>t-600&&c.iat<=t+30,'Invalid token scope or lifetime',403)
 const repo='ashlygoosen-lang/Qicket'
 check(c.repository===repo&&String(c.repository_id)==='1503297554'&&String(c.repository_owner_id)==='343161169'&&c.ref==='refs/heads/main'&&c.workflow_ref===repo+'/.github/workflows/website.yml@refs/heads/main'&&['push','workflow_dispatch'].includes(c.event_name)&&/^[a-f0-9]{40}$/.test(c.sha),'Deployment source denied',403)
 const keys=await fetch(issuer+'/.well-known/jwks',{headers:{'User-Agent':'Qicket-Deployment'},redirect:'manual',signal:AbortSignal.timeout(10000)})
 check(keys.ok,'GitHub signing keys unavailable',503)
 const jwk=(await keys.json()).keys.find(k=>k.kid===header.kid&&k.kty==='RSA')
 check(jwk,'Unknown GitHub key',403)
 const key=await crypto.subtle.importKey('jwk',{kty:'RSA',e:jwk.e,n:jwk.n},{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify'])
 check(await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode64(sig),encoded(head+'.'+body)),'Invalid signature',403)
 return c
}
async function deployed(env){
 const row=await env.DB.prepare('SELECT v FROM config WHERE k=?').bind(releaseKey).first()
 return row?JSON.parse(row.v):null
}
async function publishWeb(req,env){
 try{return await applyRelease(req,env)}
 catch(e){
 if(e.status)throw e
 console.error('Publish failed',e.name,String(e.message).replace(/[A-Za-z0-9_.-]{32,}/g,'[redacted]').slice(0,180),e.stack?.split('\n')[1])
 throw e
 }
}
async function applyRelease(req,env){
 const c=await githubIdentity(req)
 const length=Number(req.headers.get('content-length'))
 check(length>0&&length<=9000000,'Invalid release size',413)
 const data=await req.json(),{html,css,js,adminHtml,adminJs,adminCss,reports}=data
 check([html,css,js,adminHtml,adminJs,adminCss].every(s=>typeof s==='string'&&s.trim().length>0)&&Array.isArray(reports)&&data.sha===c.sha,'Invalid assets')
 const run=Number(c.run_id)
 check(Number.isSafeInteger(run)&&run>0,'Invalid workflow run')
 const current=await deployed(env)
 if(current?.run===run&&current.sha===c.sha)return json({sha:c.sha})
 check(!current||run>current.run,'Newer run already published',409)
 check(/^[0-9a-f]{64}$/.test(data.backend),'Missing backend revision')
 const release={sha:c.sha,backend:data.backend,run,html,css,js,adminHtml,adminJs,adminCss,reports,images:{}}
 check(encoded(JSON.stringify(release)).length<900000,'Text assets too large',413)
 for(const name of ['features','newsArt','covers','signal']){
  const bytes=decode64(data[name])
  check(bytes.length>50&&bytes[0]===255&&bytes[1]===216,'Expected JPEG asset')
  const key='web/'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('')
  if(current?.images[name]!==key)await env.BUCKET.put(key,bytes)
  release.images[name]=key
 }
 const r=await env.DB.prepare("INSERT INTO config(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v WHERE json_extract(config.v,'$.run') < ?").bind(releaseKey,JSON.stringify(release),run).run()
 check(r.meta.changes,'Superseded',409)
 return json({sha:c.sha})
}
async function webAsset(env,key,fallback,type){
 const release=await deployed(env)
 const response=asset(release?.[key]??fallback,type,key==='html')
 response.headers.set('X-Qicket-Release',release?.sha||'embedded')
 return response
}
async function webImage(env,name,fallback){
 const release=await deployed(env)
 const obj=release&&await env.BUCKET.get(release.images[name])
 return new Response(obj?.body||decode64(fallback),{headers:{'Content-Type':'image/jpeg','Cache-Control':'no-cache','X-Qicket-Release':obj?release.sha:'embedded'}})
}

async function publishFilms(req,env){
 await githubIdentity(req)
 const name=req.headers.get('x-film')
 const films={
 echo09:['Echo 09','EBE712037508540DE40C4B87B604E923D83B051AB66F42E048A85ACBC1303E97'],
 keeper:['Lightkeeper','CB8209ABE0D4DC09A355ECC1CA10B9D76F345FF488A694193F1C46530A1FF11E'],
 lasttrain:['The Last Train','D69234A9938A4A0C2FBDAF03A124E9D729DC0C6B357D3A5A714FA25624ED3F4C']}
 check(Object.hasOwn(films,name)&&Number(req.headers.get('content-length'))<=1500000)
 const [title,expected]=films[name],id='studio-'+name
 const bytes=await req.arrayBuffer()
 check(Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase()===expected,'Film mismatch')
 const q=(sql,...args)=>env.DB.prepare(sql).bind(...args)
 if(await q('SELECT id FROM clips WHERE id=?',id).first())return json({id})
 await env.BUCKET.put(id,bytes,{httpMetadata:{contentType:'video/mp4'}})
 await env.DB.batch([q("INSERT OR IGNORE INTO people(uid,name,created) VALUES('qicket-studio','qicket_studio',?)",now()),q("INSERT OR IGNORE INTO clips(id,owner,title,state,created,premium,ai) SELECT ?,name,?,'published',?,0,0 FROM people WHERE uid='qicket-studio'",id,title,now())])
 check(await q('SELECT id FROM clips WHERE id=?',id).first(),'Studio unavailable')
 return json({id})
}
