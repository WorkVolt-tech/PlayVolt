// Private session store: transaction and lease clock share the Durable Object.
export function createSqliteStorySessionStore(storage,{clock=Date.now}={}){
 if(typeof storage?.transactionSync!=='function'||typeof storage.sql?.exec!=='function')throw Error('SQLite session storage required');
 const sql=storage.sql;sql.exec('CREATE TABLE IF NOT EXISTS story_sessions (id TEXT PRIMARY KEY, payload TEXT NOT NULL)');
 return {async transact(id,update){
  if(typeof id!=='string'||!/^[-_a-zA-Z0-9]{1,128}$/.test(id))throw Error('invalid session identity');
  return storage.transactionSync(()=>{
   const row=sql.exec('SELECT payload FROM story_sessions WHERE id=?',id).toArray()[0],now=clock();
   const next=update(row?JSON.parse(row.payload):null,now);
   if(!next||next.then||next.id!==id)throw Error('invalid session update');
   const payload=JSON.stringify(next);if(new TextEncoder().encode(payload).length>8*1024*1024)throw Error('session checkpoint too large');
   sql.exec('INSERT INTO story_sessions(id,payload) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload',id,payload);
   return JSON.parse(payload);
  });
 }};
}
