import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {join} from 'node:path'
export function plan(root='.'){
 const migrations=fs.readdirSync(join(root,'drizzle')).sort()
 assert(migrations.length&&migrations[0]==='0000_launch.sql')
 const files=['src/api.js','src/daily.js','src/publish.js']
 for(const [i,name] of migrations.entries()){
  assert(/^\d{4}_[a-z0-9_]+\.sql$/.test(name)&&Number(name.slice(0,4))===i,'Append numbered migrations in order')
  files.push('drizzle/'+name)
 }
 const values={}
 for(const path of files){
  const file=join(root,path)
  assert(fs.lstatSync(file).isFile()&&fs.statSync(file).size<600000)
  values[path]=fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n').trimEnd()+'\n'
  if(path.startsWith('drizzle/')){
   for(const part of values[path].split('--> statement-breakpoint')){
    const sql=part.trim().replace(/;$/,'')
    assert(!/;|--|\/\*/.test(sql)&&/^(CREATE\s+(?:TABLE|(?:UNIQUE\s+)?INDEX)\s+|ALTER\s+TABLE\s+\w+\s+ADD\s+(?:COLUMN\s+)?\w+\s+)(?!.*\bAS\s+SELECT\b)/is.test(sql),'Only additive schema statements are automatic: '+path)
   }
  }
 }
 return {values,migrations,digest:createHash('sha256').update(JSON.stringify(values)).digest('hex')}
}
export function checkHistory(old,next){
 for(const name of old.migrations){
  const path='drizzle/'+name
  assert.equal(old.values[path],next.values[path],'Applied migration modified or deleted: '+name)
 }
}
