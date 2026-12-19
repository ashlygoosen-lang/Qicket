import {DatabaseSync} from 'node:sqlite'
import {plan,checkHistory} from './release-plan.mjs'
import assert from 'node:assert/strict'
const p=plan()
if(process.argv[2])checkHistory(plan(process.argv[2]),p)
const db=new DatabaseSync(':memory:')
db.exec('PRAGMA foreign_keys=ON')
for(const name of p.migrations){
 for(const sql of p.values['drizzle/'+name].split('--> statement-breakpoint'))db.exec(sql)
}
assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[])
assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
db.close()
console.log('Validated schema',p.migrations,p.digest)
