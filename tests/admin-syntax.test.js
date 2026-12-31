import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
test('admin script parses and preserves the authenticated admin endpoint',()=>{
 const source=readFileSync(new URL('../admin.js',import.meta.url),'utf8');
 assert.doesNotThrow(()=>new vm.Script(source));
 const start=source.indexOf('window.REEPD_API.replace(');const end=source.indexOf("+'/admin'",start);
 assert.ok(start>=0&&end>start);
 const path=source.slice(start,end)+"+'/admin'";
 for(const base of ['https://example.test','https://example.test/','https://example.test///']){
  assert.equal(vm.runInNewContext(path,{window:{REEPD_API:base}}),'https://example.test/admin');
 }
 assert.ok(source.includes("Authorization:'Bearer '+data.session.access_token"));
});
