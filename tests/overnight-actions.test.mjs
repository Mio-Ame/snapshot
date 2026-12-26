import test from 'node:test';
import assert from 'node:assert/strict';
import {createActionGate} from '../action-gate.js';
test('duplicate clicks cannot unlock an in-flight action or re-enable an unavailable button',()=>{
 const gate=createActionGate(),btn={disabled:false},a={target:{closest:()=>btn}},b={target:{closest:()=>btn}};
 assert.equal(gate.acquire(a),true);assert.equal(btn.disabled,true);assert.equal(gate.acquire(b),false);
 gate.release(b);assert.equal(gate.acquire(b),false);gate.release(a);assert.equal(btn.disabled,false);
 btn.disabled=true;assert.equal(gate.acquire(b),true);gate.release(b);assert.equal(btn.disabled,true);
});
