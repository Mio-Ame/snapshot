import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src=readFileSync(new URL('../native-tavern-ui.js',import.meta.url),'utf8');
test('native trigger leaves unchanged DOM intact', () => {
 const a=src.indexOf('function setTriggerContent'); const b=src.indexOf('\nfunction ',a+1);
 const set=new Function('escapeHtml','NATIVE_GROUP_ICON_SVG','NATIVE_CHEVRON_DOWN_SVG',src.slice(a,b)+';return setTriggerContent;')(s=>s,'<svg></svg>','<svg></svg>');
 let html='',writes=0; const btn={get innerHTML(){return html;},set innerHTML(v){writes++;html=v;}};
 set(btn,'分组');set(btn,'分组');assert.equal(writes,1);set(btn,'其他');assert.equal(writes,2);
});
test('native list mutation transactions drain their own observer records', () => {
 for(const kind of ['user','char']) assert.match(src,new RegExp(`finally \\{\\s*try \\{ ${kind}Obs\\?\\.takeRecords`));
 assert.match(src,/if \(isMutatingUserList \|\| !activeUserTag \|\| !hasExternalListMutation/);
 assert.match(src,/if \(isMutatingCharList \|\| !activeCharTag \|\| !hasExternalListMutation/);
});
