import test from 'node:test';
import assert from 'node:assert/strict';
import {computeQuickSwitcherPosition,clampQuickSwitcherPos} from '../quick-switcher-model.js';
const groups={narrow:[[320,568],[375,667]],phone:[[390,844],[430,932]],landscape:[[844,390],[375,200]],tablet:[[600,600],[768,1024],[1024,768]],desktop:[[1280,800],[2560,1080]]};
for(const [kind,sizes] of Object.entries(groups)) test(`${kind}: quick panel and persisted custom sizes stay in visible viewport`,()=>{
 for(const [width,height] of sizes){
  const viewport={width,height,offsetLeft:25,offsetTop:50};
  const pos=computeQuickSwitcherPosition({viewport,source:'ball',anchorRect:{left:width-40,top:height-30,width:40,height:40}});
  assert.ok(pos.left>=25);assert.ok(pos.left+pos.width<=25+width);assert.ok(pos.top>=50);
  const custom=clampQuickSwitcherPos({x:9999,y:9999},{viewport,customSize:{width:3000,height:3000}});
  assert.ok(custom.left>=33);assert.ok(custom.top>=62);assert.ok(custom.left+custom.width<=25+width-8);assert.ok(custom.top+custom.maxHeight<=50+height-12);
  if(width<640){assert.equal(pos.centered,false);assert.equal(pos.left,Math.round(25+(width-pos.width)/2));}
 }
});
