"""UI regression for a disposable SillyTavern instance on loopback port 17561."""
import argparse
import shutil
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--engine',choices=['chromium','webkit'],default='chromium')
args=parser.parse_args()
with sync_playwright() as p:
    engine=getattr(p,args.engine)
    browser=engine.launch(executable_path=shutil.which('chromium') if args.engine=='chromium' else engine.executable_path)
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True)
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto('http://127.0.0.1:17561/',wait_until='domcontentloaded',timeout=60000)
    page.locator('#chrono-shadow-host').wait_for(state='attached',timeout=60000)
    page.evaluate('''async()=>{
      const base='/scripts/extensions/third-party/snapshot/';
      window.api=await import(base+'api.js');
      window.modal=await import(base+'local-entry-schemes-modal.js');
      window.shadow=document.querySelector('#chrono-shadow-host').shadowRoot;
    }''')
    page.wait_for_function('api.isIdbHydrated() && !document.querySelector("#loader")?.offsetHeight')
    page.keyboard.press('Alt+s')
    assert page.locator('.snap-home-section-head').inner_text().startswith('我的方案')
    page.evaluate('window.original=structuredClone(api.loadStore())')
    page.locator('#snap-save-new-btn').click()
    page.locator('#snap-ss-name').fill('视觉回归')
    page.locator('#snap-ss-confirm-btn').click()
    page.locator('[data-snap-apply]').first.wait_for()
    page.evaluate('''()=>{const snap=api.loadStore().snapshots[0];snap.scope.charVersion=true;snap.charVersion={name:'当前设定',fields:{description:'Fixture'}};}''')
    page.locator('#snap-search-input').fill('视觉')
    page.locator('.snap-manifest-pill[title="角色设定：当前设定"]').wait_for()
    assert page.locator('.snap-manifest-pill[title="角色设定：当前设定"]').inner_text()=='角色设定'
    for mode in ['light','dark']:
        page.evaluate('''async mode=>{
          const skin=await import('/scripts/extensions/third-party/snapshot/skin.js');
          const settings=skin.sanitizeSkinSettings({appearanceMode:mode,useAmbientEngine:true,ambientColor:'#4e6882'});
          api.loadStore().settings.skin=settings;
          api.persistStore(api.loadStore());
          skin.applySkinToShadow(shadow.querySelector('.snap-root'),null,settings);
        }''',mode)
        page.wait_for_timeout(250)
        assert page.evaluate('shadow.querySelector(".snap-root").classList.contains("is-dark")')==(mode=='dark')
        print('home',mode,page.locator('.snap-plan-card').first.evaluate('el=>getComputedStyle(el).backgroundColor'))
        page.screenshot(path=f'/workspace/scratch/home-{args.engine}-{mode}.png')
    page.evaluate('''()=>{

      const group={id:'g',name:'柏宝箱测试分组',enabled:true};
      window.norm={prompts:[{id:'a',name:'Alpha',enabled:true},{id:'b',name:'Beta',enabled:false}],groups:[group],groupsById:{g:group},promptGroupMap:{a:'g',b:'g'}};
      window.state={store:api.loadStore(),loadedPresetName:'Fixture',livePresetNorm:norm};
      state.store.presetSchemes={Fixture:[{id:'full',name:'全量 <A>',mode:'full',prompts:{a:true,b:false},groups:{g:true}},{id:'partial',name:'局部',mode:'partial',prompts:{b:false}}]};
      window.shell={shadow,toast:(...args)=>console.log(...args),registerOverlay:()=>()=>{}};
      window.openPreset=()=>modal.openPresetSchemesModal(shell,state,{presetName:'Fixture',getPrompts:()=>norm.prompts,getPresetNorm:()=>norm});
      openPreset();
    }''')
    overlay=page.locator('.snap-local-schemes-overlay')
    assert overlay.locator('.snap-bg-picker-head strong').inner_text()=='条目方案'
    assert not overlay.locator('[data-ls-expand],#snap-ls-save-full-btn,.snap-ls-section-title').count()
    overlay.locator('[data-ls-edit-partial="full"]').click()
    overlay.locator('#snap-ls-full-all-off').click()
    overlay.locator('[data-ls-group-fold="g"]').click()
    assert overlay.locator('[data-ls-partial-target][aria-checked="false"]').count()==2
    assert overlay.locator('[data-ls-group-target="g"]').get_attribute('aria-checked')=='false'
    overlay.locator('#snap-ls-save-btn').click()
    assert page.evaluate('state.store.presetSchemes.Fixture.find(s=>s.id==="full").prompts.a') is False
    overlay.locator('[data-ls-edit-partial="full"]').click()
    overlay.locator('#snap-ls-full-all-on').click()
    overlay.locator('#snap-ls-save-as-new-btn').click()
    assert page.evaluate('state.store.presetSchemes.Fixture.length')==3
    overlay.locator('[data-ls-edit-partial="partial"]').click()
    overlay.locator('#snap-ls-partial-clear').click()
    assert not overlay.locator('[data-ls-partial-check]:checked').count()
    overlay.locator('#snap-ls-partial-search').fill('Beta')
    overlay.locator('#snap-ls-partial-pick-results').click()
    overlay.locator('#snap-ls-selected-off').click()
    overlay.locator('#snap-ls-save-btn').click()
    assert page.evaluate('Object.keys(state.store.presetSchemes.Fixture.find(s=>s.id==="partial").prompts)')==['b']
    assert page.evaluate('Object.values(state.store.presetSchemes.Fixture.find(s=>s.id==="partial").prompts).every(v=>v===false)')
    card=overlay.locator('[data-ls-id="full"]')
    card.locator('summary').click()
    card.locator('[data-ls-overwrite]').click()
    assert '确认用当前开关覆盖' in card.inner_text()
    card.locator('[data-ls-overwrite]').click()
    assert page.evaluate('state.store.presetSchemes.Fixture.find(s=>s.id==="full").prompts.a') is True
    for width,height in [(320,568),(390,844),(844,390)]:
        page.set_viewport_size({'width':width,'height':height})
        card.locator('summary').click()
        page.wait_for_timeout(150)
        assert overlay.evaluate('(el)=>el.scrollWidth<=el.clientWidth+1')
        page.screenshot(path=f'/workspace/scratch/schemes-{args.engine}-{width}.png')
        card.locator('summary').click()
    card.locator('summary').click()
    card.locator('[data-ls-delete]').click()
    assert page.evaluate('state.store.presetSchemes.Fixture.some(s=>s.id==="full")')
    card.locator('[data-ls-delete]').click()
    assert not page.evaluate('state.store.presetSchemes.Fixture.some(s=>s.id==="full")')
    overlay.locator('#snap-ls-close-btn').click()
    page.evaluate('''()=>{
      state.store.worldbookSchemes={Book:[{id:'wb',name:'书方案',mode:'full',entries:{1:{disable:false,constant:true}}}]};
      modal.openWorldbookSchemesModal(shell,state,{bookName:'Book',getEntries:()=>[{uid:1,name:'One',disable:false,constant:true}]});
    }''')
    overlay.locator('[data-ls-edit-partial="wb"]').click()
    overlay.locator('#snap-ls-full-all-off').click()
    overlay.locator('#snap-ls-save-btn').click()
    assert page.evaluate('state.store.worldbookSchemes.Book[0].entries[1].disable') is True
    assert page.evaluate('state.store.worldbookSchemes.Book[0].entries[1].constant') is True
    overlay.locator('#snap-ls-close-btn').click()
    page.evaluate('''()=>{
      state.store.worldbookCombos=[{id:'combo',name:'组合',globalBooks:['Book'],charPrimary:'',charAdditional:[],books:{Book:{entries:{1:{disable:false,constant:true}},entryNames:{1:'One'}}}}];
      modal.openWorldbookSchemesModal(shell,state,{initialMode:'combo'});
    }''')
    overlay.locator('[data-ls-combo-edit="combo"]').click()
    overlay.locator('[data-ls-combo-entry="1"]').click()
    overlay.locator('#snap-ls-combo-save-edit').click()
    assert page.evaluate('state.store.worldbookCombos[0].books.Book.entries[1].disable') is True
    assert page.evaluate('state.store.worldbookCombos[0].books.Book.entries[1].constant') is True
    overlay.locator('#snap-ls-close-btn').click()
    page.evaluate("""async()=>{
      const skin=await import('/scripts/extensions/third-party/snapshot/skin.js');
      const root=shadow.querySelector('.snap-root');
      for(const mode of ['light','dark']) {
        skin.applySkinToShadow(root,null,{appearanceMode:mode,useAmbientEngine:true,ambientColor:'#4e6882'});
        if(root.getAttribute('data-snap-theme')!==mode) throw Error('theme mismatch');
      }
      const native=await import('/scripts/extensions/third-party/snapshot/native-tavern-ui.js');
      window.nativeAbort=new AbortController();
      window.nativeUi=native.createNativeTavernUiController({
        isEnabled:()=>true,isCharBarEnabled:()=>true,isPersonaBarEnabled:()=>true,
        getCurrentPersona:()=>({avatar_id:'test',name:'Fixture'}),getCurrentCharacter:()=>({id:'test',name:'Fixture'}),
        getStore:()=>window.emptyVersions ? {} : ({personaVersions:{test:[{id:'v',name:'User version'}]},activePersonaVersions:{test:'v'},charVersions:{test:[{id:'c',name:'Char version'}]},activeCharVersions:{test:'c'}}),
        getPersonas:()=>[],getCharacters:()=>[],signal:nativeAbort.signal
      });
      document.getElementById('snapshot-native-persona-bar')?.remove();
      document.getElementById('chrono-native-char-version')?.remove();
      nativeUi.sync();
    }""")
    for trigger in ['snapshot-native-persona-bar','chrono-native-char-version']:
        page.locator('#'+trigger).evaluate('(el)=>el.click()')
        pop=page.locator('#chrono-native-inline-popover')
        pop.wait_for()
        assert pop.locator('.chrono-native-pop-title').count()==1
        active=pop.locator('.chrono-native-pop-item.is-active')
        assert active.count()==1
        assert active.evaluate("el=>getComputedStyle(el,'::after').content")=='"✓"'
        action=pop.locator('.is-action')
        assert action.evaluate("el=>getComputedStyle(el).borderTopStyle")=='solid'
        for theme in ['is-light','is-dark']:
            pop.evaluate('(el,theme)=>{el.classList.remove("is-light","is-dark");el.classList.add(theme)}',theme)
            page.screenshot(path=f'/workspace/scratch/native-{args.engine}-{trigger}-{theme}.png')
        page.keyboard.press('Escape')
        page.evaluate('window.emptyVersions=true')
        page.locator('#'+trigger).evaluate('(el)=>el.click()')
        empty=page.locator('.chrono-native-pop-empty')
        assert empty.count()==1
        assert empty.evaluate('el=>getComputedStyle(el).textAlign')=='center'
        page.keyboard.press('Escape')
        page.evaluate('window.emptyVersions=false')
    page.evaluate('nativeAbort.abort(); api.persistStore(original)')
    assert not errors,errors
    print('PASS',args.engine,'grouped full/partial editor, bulk switches, copy, confirmation, narrow menus, worldbook and combo draft')
    browser.close()
