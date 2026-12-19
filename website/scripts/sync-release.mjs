// Run only from the trusted Sites checkout. Read the exact revision queued by GitHub Actions.
import fs from 'node:fs'
import os from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {plan,checkHistory} from './release-plan.mjs'
const endpoint='https://flicker-shorts.vincent-kafu-2671.chatgpt.site/_release'
async function status(){
 const r=await fetch(endpoint,{redirect:'error',cache:'no-store'})
 assert(r.ok)
 return r.json()
}
const q=await status()
if(!q.pending){console.log('Current',q.active);process.exit(0)}
assert(/^[0-9a-f]{40}$/.test(q.sha)&&/^[0-9a-f]{64}$/.test(q.requested))
const temp=fs.mkdtempSync(join(os.tmpdir(),'qicket-release-'))
function git(...args){execFileSync('git',args,{cwd:temp,env:{...process.env,GIT_TERMINAL_PROMPT:'0'}})}
git('init','-q')
git('fetch','-q','--depth=1','https://github.com/ashlygoosen-lang/Qicket.git',q.sha)
git('checkout','-q','FETCH_HEAD','--','website/src','website/drizzle')
const source=join(temp,'website')
const next=plan(source),previous=plan()
assert.equal(next.digest,q.requested)
checkHistory(previous,next)
assert.equal((await status()).sha,q.sha,'A newer push is queued')
for(const [path,text] of Object.entries(next.values)){
 if(previous.values[path]!==text)fs.writeFileSync(path,text)
}
console.log('Prepared',q.sha,next.digest,next.migrations)
