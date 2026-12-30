// Private SQLite-backed storage adapter for a server-owned Durable Object.
// No HTTP route and no access to the legacy client-writable character tables.
// Use one stable owner/object per account. The record and receipt ledger commit
// together; a rejected transaction cannot partially credit inventory or XP.
const MAX_BYTES=1024*1024;
const clone=o=>JSON.parse(JSON.stringify(o));
export function createSqliteStoryCharacterStore(storage){
 if(typeof storage?.transactionSync!=='function'||typeof storage.sql?.exec!=='function')throw Error('SQLite durable storage required');
 const sql=storage.sql;
 sql.exec('CREATE TABLE IF NOT EXISTS approved_story_character (user_id TEXT PRIMARY KEY, revision INTEGER NOT NULL, payload TEXT NOT NULL)');
 const valid=id=>typeof id==='string'&&id.length>0&&id.length<=128;
 const read=id=>{if(!valid(id))throw Error('invalid account');const row=sql.exec('SELECT payload FROM approved_story_character WHERE user_id = ?',id).toArray()[0];return row?JSON.parse(row.payload):null;};
 const write=(id,r)=>{if(r?.userId!==id||r.approved!==true||!Number.isSafeInteger(r.revision)||r.revision<1)throw Error('invalid approved record');const payload=JSON.stringify(r);if(new TextEncoder().encode(payload).length>MAX_BYTES)throw Error('character storage capacity exceeded');sql.exec('INSERT INTO approved_story_character (user_id, revision, payload) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET revision = excluded.revision, payload = excluded.payload',id,r.revision,payload);return clone(r);};
 return {
  async readApprovedCharacter(id){return read(id);},
  // Internal provisioning only; cannot overwrite an existing approved record.
  async provision(record){return storage.transactionSync(()=>{const id=record?.userId;if(read(id)!==null)throw Error('character already exists');return write(id,record);});},
  async transact(id,update){return storage.transactionSync(()=>{const old=read(id);if(!old)throw Error('approved character unavailable');const next=update(clone(old),Date.now());if(next===null||next?.then||!Number.isSafeInteger(next?.revision)||next.revision<old.revision||next.revision>old.revision+1)throw Error('invalid character revision');if(next.revision===old.revision){if(JSON.stringify(next)!==JSON.stringify(old))throw Error('unversioned update');return old;}return write(id,next);});}
 };
}
