"""Run against a disposable local SillyTavern profile. Writes fixture snapshots/settings."""
import argparse
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--engine',choices=['chromium','webkit'],default='chromium')
parser.add_argument('--isolated-port',type=int,required=True)
parser.add_argument('--artifacts',default='/tmp/chrono-liquid-smoke')
args=parser.parse_args()
artifacts=Path(args.artifacts);artifacts.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    engine=getattr(p,args.engine)
    browser=engine.launch(executable_path=shutil.which('chromium') if args.engine=='chromium' else engine.executable_path)
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True)
    page.bring_to_front()
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(f'http://127.0.0.1:{args.isolated_port}/',wait_until='domcontentloaded',timeout=60000)
    page.locator('#chrono-shadow-host').wait_for(state='attached',timeout=60000)
    page.evaluate('''async()=>{
      const base='/scripts/extensions/third-party/snapshot/';
      window.api=await import(base+'api.js');window.skin=await import(base+'skin.js');
      window.segments=await import(base+'liquid-segments.js');
      window.shadow=document.querySelector('#chrono-shadow-host').shadowRoot;
      window.root=shadow.querySelector('.snap-root');
    }''')
    page.wait_for_function('api.isIdbHydrated() && !document.querySelector("#loader")?.offsetHeight')
    page.evaluate('window.original=structuredClone(api.loadStore())')
    try:
        page.keyboard.press('Alt+s')
        page.locator('#snap-save-new-btn').click()
        page.locator('#snap-ss-name').fill('Liquid optical fixture')
        page.locator('#snap-ss-confirm-btn').click()
        page.locator('.snap-plan-card').first.wait_for()
        page.evaluate("window.materialStyle=document.createElement('style');materialStyle.textContent='* {transition:none!important;animation:none!important}';shadow.appendChild(materialStyle)")
        for mode in ['light','dark']:
            for texture in ['liquid','frost','minimal','solid']:
                page.evaluate('''({mode,texture})=>{
                  const preset=skin.TEXTURE_PRESETS.find(t=>t.id===texture);
                  const settings=skin.sanitizeSkinSettings({...api.loadStore().settings.skin,appearanceMode:mode,useAmbientEngine:true,texture,opacity:preset.opacity,blur:preset.blur});
                  api.loadStore().settings.skin=settings;api.persistStore(api.loadStore());skin.applySkinToShadow(root,null,settings);
                }''',{'mode':mode,'texture':texture})
                page.wait_for_timeout(400)
                result=page.evaluate('''()=>{
                  const alpha=css=>{const c=document.createElement('canvas');c.width=c.height=1;const ctx=c.getContext('2d');ctx.fillStyle=css;ctx.fillRect(0,0,1,1);return ctx.getImageData(0,0,1,1).data[3]/255;};
                  return {solid:root.classList.contains('is-solid-texture'),dark:root.classList.contains('is-dark'),
                    shellAlpha:alpha(getComputedStyle(shadow.querySelector('.snap-drawer')).backgroundColor),
                    canvasAlpha:alpha(getComputedStyle(shadow.querySelector('.snap-drawer-main')).backgroundColor),
                    cardAlpha:alpha(getComputedStyle(shadow.querySelector('.snap-plan-card')).backgroundColor)};
                }''')
                print(mode,texture,result)
                assert result['solid']==(texture=='solid')
                assert result['dark']==(mode=='dark')
                assert result['canvasAlpha']==0
                if texture=='solid': assert result['shellAlpha']==1 and result['cardAlpha']>.94
                else: assert result['shellAlpha']<.9 and result['cardAlpha']<.65
                if texture in ['liquid','solid']:
                    page.screenshot(path=str(artifacts/f'{args.engine}-{mode}-{texture}.png'))
        page.evaluate('materialStyle.remove()')
        page.locator('#snap-open-skin-btn').click()
        page.locator('[data-seg-id="明暗外观"].has-liquid-thumb').wait_for()
        page.locator('[data-skin-mode="light"]').click()
        page.wait_for_timeout(350)
        assert page.locator('[data-seg-id="明暗外观"] > .snap-seg-thumb').count()==1
        page.locator('#snap-sub-back-btn').click()
        page.locator('#snap-open-settings-btn').click()
        page.wait_for_function("root.querySelectorAll('.snap-seg.has-liquid-thumb').length>=3")
        page.locator('#snap-sub-back-btn').click()
        page.evaluate("()=>{\n          api.loadStore().worldbookCombos=[{id:'liquid-fixture',name:'Fixture',globalBooks:[],charPrimary:'',charAdditional:[],books:{}}];\n          api.loadStore().settings.defaultOpenMode='mini';api.loadStore().settings.launcherMode='ball';api.persistStore(api.loadStore());\n        }")
        page.keyboard.press('Alt+s')
        page.locator('#chrono-floating-ball').tap()
        page.locator('[data-seg-id="qs-mode"].has-liquid-thumb').wait_for()
        page.locator('[data-qs-tab="entries"]').click()
        page.wait_for_timeout(350)
        assert page.locator('[data-seg-id="qs-mode"] > .snap-seg-thumb').count()==1
        page.locator('[data-qs-tab="schemes"]').click()
        page.keyboard.press('Alt+s')
        page.keyboard.press('Alt+s')
        # Real DOM geometry, replacement and reduced-motion probes share the drawer's observer.
        result=page.evaluate('''async()=>{
          const wait=ms=>new Promise(r=>setTimeout(r,ms));
          const host=document.createElement('div');host.id='liquid-fixture';host.style.cssText='position:fixed;left:20px;top:100px;width:250px;pointer-events:auto;z-index:999';root.appendChild(host);
          const draw=i=>{host.innerHTML=`<div class="snap-seg" data-seg-id="probe" style="display:flex;width:100%"><button class="${i===0?'active':''}">First</button><button class="${i===1?'active':''}">Second</button></div>`;segments.syncLiquidSegThumbs(root);};
          draw(0);const oldLeft=host.querySelector('button').offsetLeft;
          if(!host.querySelector('.snap-seg-thumb.is-instant')) throw Error('initial animation');
          draw(1);const thumb=host.querySelector('.snap-seg-thumb'),target=host.querySelectorAll('button')[1].offsetLeft;
          if(!thumb.classList.contains('is-gliding')) throw Error('redraw did not glide');
          const start=new DOMMatrix(getComputedStyle(thumb).transform).m41;
          if(Math.abs(start-oldLeft)>2) throw Error('redraw lost origin');
          const animations=thumb.getAnimations();
          const slide=animations.find(a=>a.transitionProperty==='transform');
          if(!slide) throw Error('missing transform transition');
          for(const animation of animations){animation.pause();animation.currentTime=70;}
          const mid=new DOMMatrix(getComputedStyle(thumb).transform).m41;
          if(!(mid>oldLeft+1&&mid<target-1)) throw Error('invalid interpolated position '+mid);
          for(const animation of animations) animation.finish();
          await wait(300);const end=new DOMMatrix(getComputedStyle(thumb).transform).m41;
          if(Math.abs(end-target)>1 || thumb.classList.contains('is-gliding')) throw Error('glide did not finish');
          if(getComputedStyle(thumb).transitionProperty.includes('filter')) throw Error('filter animated');
          for(let i=0;i<50;i++)draw(i%2);
          await wait(350);
          if(host.querySelectorAll('.snap-seg-thumb').length!==1) throw Error('duplicate thumbs');
          window.fixtureHost=host;
          return {oldLeft,start,mid,end,target,replacements:50};
        }''')
        print('redraw',result)
        for width,height in [(320,568),(844,390),(390,844)]:
            page.set_viewport_size({'width':width,'height':height})
            page.evaluate("fixtureHost.style.width=(innerWidth-50)+'px'")
            page.wait_for_function('''()=>{const seg=fixtureHost.firstElementChild,b=seg.querySelector('.active'),t=seg.querySelector('.snap-seg-thumb');return Math.abs(new DOMMatrix(getComputedStyle(t).transform).m41-b.offsetLeft)<1 && Math.abs(t.offsetWidth-b.offsetWidth)<1;}''',timeout=15000)
        page.emulate_media(reduced_motion='reduce')
        page.evaluate('''()=>{const seg=fixtureHost.firstElementChild;seg.querySelectorAll('button').forEach(b=>b.classList.toggle('active'));segments.syncLiquidSegThumbs(root);}''')
        assert page.evaluate('''()=>{const t=fixtureHost.querySelector('.snap-seg-thumb');return t.classList.contains('is-instant')&&!t.classList.contains('is-gliding')&&getComputedStyle(t).transitionDuration==='0s';}''')
        # Aborting a local synchronizer removes its observers, thumbs and cached geometry.
        page.evaluate('''()=>{
          const ac=new AbortController();const local=document.createElement('div');local.innerHTML='<div class="snap-seg"><button class="active">A</button><button>B</button></div>';root.appendChild(local);
          const cleanup=segments.observeLiquidSegThumbs(local,{signal:ac.signal,segKeyPrefix:'cleanup'});segments.syncLiquidSegThumbs(local,{segKeyPrefix:'cleanup'});ac.abort();cleanup();
          if(local.querySelector('.snap-seg-thumb,.has-liquid-thumb')) throw Error('cleanup failed');local.remove();fixtureHost.remove();
        }''')
        assert not errors,errors
        print('PASS',args.engine,'8 material cases, live settings, redraw, 50 replacements, resize, reduced motion and cleanup')
    finally:
        page.evaluate('api.persistStore(original)')
        browser.close()
