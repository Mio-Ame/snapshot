import test from 'node:test';
import assert from 'node:assert/strict';
import {createFrameScheduler} from '../frame-scheduler.js';
test('viewport bursts coalesce into one frame and abort cancels work',()=>{
 let queue=[], calls=0,cancelled=[];const ac=new AbortController();
 const schedule=createFrameScheduler(()=>calls++,ac.signal,fn=>(queue.push(fn),queue.length),id=>cancelled.push(id));
 schedule();schedule();assert.equal(queue.length,1);queue.shift()();assert.equal(calls,1);
 schedule();ac.abort();assert.equal(cancelled.length,1);queue.shift()();assert.equal(calls,1);schedule();assert.equal(queue.length,0);
});
