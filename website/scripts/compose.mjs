import {plan} from './release-plan.mjs'
const revision=plan()
import fs from 'node:fs'
const read=n=>fs.readFileSync('src/'+n,'utf8')
const fields={backendDigest:revision.digest,schemaVersions:revision.migrations,features:fs.readFileSync('src/features.jpg').toString('base64'),reports:JSON.parse(read('reports.json')),newsArt:fs.readFileSync('src/news.jpg').toString('base64'),html:read('index.html'),css:read('style.css')+'\n'+read('news.css'),js:read('news.js')+'\n'+read('app.js'),adminHtml:read('admin.html'),adminCss:read('admin.css'),adminJs:read('admin.js')}
const code=Object.entries(fields).map(([k,v])=>'const '+k+'='+JSON.stringify(v)).join('\n')
fs.mkdirSync('worker',{recursive:true})
const dest='worker/index.js'
const covers=JSON.stringify(fs.readFileSync('src/programmes.jpg').toString('base64'));const signal=JSON.stringify(fs.readFileSync('src/hero.jpg').toString('base64'))
fs.writeFileSync(dest,code+'\n'+read('daily.js')+'\n'+read('publish.js')+'\n'+read('api.js')+'\nconst covers='+covers+'\nconst signal='+signal)
