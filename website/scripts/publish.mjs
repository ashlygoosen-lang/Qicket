import {plan} from './release-plan.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const site='https://flicker-shorts.vincent-kafu-2671.chatgpt.site'
const endpoint=site+'/_publish'
const sha=process.env.GITHUB_SHA
const read=(file,encoding='utf8')=>fs.readFileSync('src/'+file,encoding)
const body={
 sha,backend:plan().digest,html:read('index.html'),js:read('news.js')+'\n'+read('app.js'),css:read('style.css')+'\n'+read('news.css'),
 adminHtml:read('admin.html'),adminJs:read('admin.js'),adminCss:read('admin.css'),reports:JSON.parse(read('reports.json')),
 covers:read('programmes.jpg','base64'),signal:read('hero.jpg','base64'),newsArt:read('news.jpg','base64'),features:read('features.jpg','base64')
}
assert(body.html.includes('/app.js')&&body.adminHtml.includes('/admin.js'))
for(const r of body.reports)assert(/^[a-zA-Z0-9_-]+$/.test(r.id)&&r.title&&r.body&&Number.isInteger(r.art))
const url=new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL)
url.searchParams.set('audience',endpoint)
const auth=await fetch(url,{headers:{Authorization:'Bearer '+process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN},redirect:'error'})
assert(auth.ok,'GitHub identity request failed')
const {value}=await auth.json()
assert(value)
console.log('::add-mask::'+value)
const result=await fetch(endpoint,{method:'POST',redirect:'manual',headers:{'Content-Type':'application/json','X-Qicket-OIDC':value},body:JSON.stringify(body)})
if(!result.ok)throw Error('Publish '+result.status+' '+(await result.text()).slice(0,160))
assert.equal((await result.json()).sha,sha)
for(const [path,key] of [['/','html'],['/style.css','css'],['/app.js','js'],['/features.jpg','features'],['/news.jpg','newsArt'],['/covers.png','covers'],['/signal.jpg','signal']]){
 const r=await fetch(site+path+'?verify='+sha,{redirect:'manual'})
 assert.equal(r.status,200,path)
 assert.equal(r.headers.get('x-qicket-release'),sha,path)
 const digest=v=>createHash('sha256').update(v).digest('hex')
 if(key==='html'){
  // The edge can inject a challenge script immediately before the closing body.
  const page=await r.text(), end=body.html.lastIndexOf('</body>')
  assert(end>0&&page.startsWith(body.html.slice(0,end))&&page.trimEnd().endsWith(body.html.slice(end).trimEnd()),path)
  continue
 }
 assert.equal(digest(Buffer.from(await r.arrayBuffer())),digest(Buffer.from(body[key],['html','css','js'].includes(key)?'utf8':'base64')),path)
}
const gate=await fetch(site+'/admin',{redirect:'manual'})
assert([301,302,303,307,308,401,403].includes(gate.status),'Admin access check failed')
console.log('Verified',site,sha)

const status=await (await fetch(site+'/_release',{cache:'no-store'})).json()
assert.equal(status.sha,sha)
assert.equal(status.requested,body.backend)
console.log(status.pending?'Backend and schema queued for Sites':'Backend and schema current',body.backend)
fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'Web assets published. Backend and database '+(status.pending?'queued for Sites':'current')+'. [Live release status]('+site+'/_release)\n')
const existing=await (await fetch(site+'/feed')).json()
for(const name of ['echo09','lasttrain','keeper']){
 if(existing.clips.some(c=>c.id==='studio-'+name))continue
 const result=await fetch(site+'/_films',{method:'POST',redirect:'error',headers:{'X-Qicket-OIDC':value,'X-Film':name,'Content-Type':'video/mp4'},body:fs.readFileSync('shorts/'+name+'.mp4')})
 if(!result.ok)throw Error('Film import '+result.status+' '+(await result.text()).slice(0,130))
}
