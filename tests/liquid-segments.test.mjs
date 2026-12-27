import test from 'node:test';
import assert from 'node:assert/strict';
import { syncLiquidSegThumbs } from '../liquid-segments.js';
import { buildSkinCssVars, applySkinToShadow } from '../skin.js';

function fixture(reduced=false) {
  const timers=new Map();
  let id=0;
  const win={matchMedia:()=>({matches:reduced}),setTimeout:fn=>{timers.set(++id,fn);return id;},clearTimeout:key=>timers.delete(key)};
  const classes=()=>{const values=new Set();return {add:x=>values.add(x),remove:x=>values.delete(x),contains:x=>values.has(x)};};
  const doc={defaultView:win,createElement:()=>({classList:classes(),style:{},setAttribute(){},get offsetWidth(){this.origin={...this.style};return 1;},remove(){this.parentElement.thumb=null;}})};
  const seg=(active=0, left=64)=>{
    const node={ownerDocument:doc,dataset:{segId:'same'},classList:classes(),id:'',thumb:null,
      getClientRects:()=>[{}],closest:()=>null,getAttribute:()=>'',
      querySelector(){return this.thumb;},prepend(thumb){this.thumb=thumb;thumb.parentElement=this;},
      children:[0,1].map(i=>({textContent:String(i),offsetLeft:i?left:3,offsetWidth:i?80:60,matches(selector){return selector==='button, .snap-seg-btn'||i===node.active;}})),active};
    return node;
  };
  const root={ownerDocument:doc,matches:()=>false,segs:[seg()],querySelectorAll(){return this.segs;}};
  return {root,seg,timers,win};
}

test('first layout is instant, redraw starts from cached geometry and repeated sync stays stable',()=>{
  const {root,seg,timers}=fixture();
  syncLiquidSegThumbs(root);
  assert.ok(root.segs[0].thumb.classList.contains('is-instant'));
  assert.equal(root.segs[0].thumb.style.width,'60px');
  root.segs=[seg(1)];
  syncLiquidSegThumbs(root);
  const thumb=root.segs[0].thumb;
  assert.deepEqual(thumb.origin,{transform:'translate3d(3px, 0, 0)',width:'60px'});
  assert.equal(thumb.style.transform,'translate3d(64px, 0, 0)');
  assert.ok(thumb.classList.contains('is-gliding'));
  syncLiquidSegThumbs(root);
  assert.equal(timers.size,1);
  for(const fn of timers.values()) fn();
  assert.equal(thumb.classList.contains('is-gliding'),false);
});

test('resize updates position, independent roots and duplicate IDs do not share geometry',()=>{
  const one=fixture(),two=fixture();
  syncLiquidSegThumbs(one.root);
  two.root.segs=[two.seg(1,100),two.seg(0)];
  syncLiquidSegThumbs(two.root);
  assert.ok(two.root.segs.every(seg=>seg.thumb.classList.contains('is-instant')));
  two.root.segs[0].children[1].offsetLeft=120;
  syncLiquidSegThumbs(two.root);
  assert.equal(two.root.segs[0].thumb.style.transform,'translate3d(120px, 0, 0)');
  assert.equal(two.root.segs[1].thumb.style.width,'60px');
  two.root.segs[0].active=0;
  syncLiquidSegThumbs(two.root,{segKeyPrefix:'fresh-scope'});
  assert.equal(two.root.segs[0].thumb.style.transform,'translate3d(3px, 0, 0)');
});

test('hidden or inactive controls keep fallback, reduced motion jumps immediately and cancels glide',()=>{
  const {root,seg,timers,win}=fixture();
  root.segs[0].getClientRects=()=>[];
  syncLiquidSegThumbs(root);
  assert.equal(root.segs[0].thumb,null);
  root.segs=[seg()];syncLiquidSegThumbs(root);
  root.segs[0].active=1;syncLiquidSegThumbs(root);
  assert.equal(timers.size,1);
  win.matchMedia=()=>({matches:true});
  root.segs[0].active=0;syncLiquidSegThumbs(root);
  assert.equal(timers.size,0);
  assert.ok(root.segs[0].thumb.classList.contains('is-instant'));
  root.segs[0].active=-1;syncLiquidSegThumbs(root);
  assert.equal(root.segs[0].thumb,null);
  assert.equal(root.segs[0].classList.contains('has-liquid-thumb'),false);
  root.segs[0].classList.remove=()=>assert.fail('inactive fallback wrote an unchanged class');
  syncLiquidSegThumbs(root);
});

test('solid surfaces are explicit and zero blur cannot silently select solid texture',()=>{
  for(const appearanceMode of ['light','dark']) for(const texture of ['liquid','frost','minimal','solid']) {
    const skin={appearanceMode,texture,useAmbientEngine:true};
    const {vars}=buildSkinCssVars(skin);
    const dark=appearanceMode==='dark';
    assert.equal(vars['--snap-card'],texture==='solid'?(dark?'rgba(30, 34, 46, 0.96)':'rgba(255, 255, 255, 0.96)'):(dark?'rgba(255, 255, 255, 0.075)':'rgba(255, 255, 255, 0.48)'));
    if(texture==='solid') assert.equal(vars['--snap-solid'],dark?'#161922':'#f2f4f8');
  }
  const flags=new Map();
  const root={setAttribute(){},classList:{toggle:(key,value)=>flags.set(key,value),add(){},remove(){}},style:{setProperty(){}}};
  applySkinToShadow(root,null,{texture:'liquid',opacity:100,blur:0});
  assert.equal(flags.get('is-solid-texture'),false);
  applySkinToShadow(root,null,{texture:'solid'});
  assert.equal(flags.get('is-solid-texture'),true);
});

test('thumb motion excludes filter animation and unsupported/no-blur paths retain translucent shells',async()=>{
  const {QUICK_SWITCHER_POLISH_STYLE:qs}=await import('../styles/quick-switcher-polish.js');
  const {APPEARANCE_POLISH_STYLE:appearance}=await import('../styles/appearance-polish.js');
  const block=qs.match(/\.snap-seg-thumb \{([^}]+)\}/)[1];
  const transition=block.match(/transition:([^;]+)/)[1];
  assert.match(transition,/transform/);
  assert.match(transition,/width/);
  assert.doesNotMatch(transition,/filter|all|shadow/);
  assert.match(qs,/@media \(prefers-reduced-motion: reduce\)/);
  assert.doesNotMatch(appearance,/background: var\(--snap-solid\) !important/);
});
