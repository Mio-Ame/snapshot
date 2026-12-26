import test from 'node:test';
import assert from 'node:assert/strict';
import {finishCleanup} from '../cleanup.js';
import {downloadJsonFile} from '../drawer-dom.js';
test('failed cleanup hook cannot skip later cleanup or final settlement',()=>{
 const calls=[];finishCleanup([()=>{throw Error('hook');},()=>calls.push('url')],()=>calls.push('removed'),()=>calls.push('warning'));
 assert.deepEqual(calls,['warning','url','removed']);
});
test('failed download click still removes anchor and schedules URL release',()=>{
 const old={document:globalThis.document,window:globalThis.window,URL:globalThis.URL};let removed=false,revoked=false;
 globalThis.document={body:{appendChild(){}},createElement:()=>({click(){throw Error('click');},remove(){removed=true;}})};
 globalThis.window={setTimeout:fn=>fn()};globalThis.URL={createObjectURL:()=> 'blob:test',revokeObjectURL:()=>{revoked=true;}};
 try {assert.throws(()=>downloadJsonFile('a.json','{}'));assert.equal(removed,true);assert.equal(revoked,true);}
 finally {Object.assign(globalThis,old);}
});
