import {test} from 'node:test'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
test('usage migration, role permissions, totals and two-account isolation',async()=>{
 const db=new PGlite()
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
   create schema auth;
   create table auth.users(id uuid primary key);
   create function auth.uid() returns uuid language sql as $$ select current_setting('request.jwt.claim.sub')::uuid $$;
   grant usage on schema auth to authenticated;`)
  for(const file of ['supabase/migrations/202612300001_reepd_usage.sql','tests/isolation.sql'])
    await db.exec(await readFile(file,'utf8'))
 }finally{await db.close()}
})
