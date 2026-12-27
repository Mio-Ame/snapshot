"""Run only against a disposable local SillyTavern profile. Writes test settings and snapshots."""
import argparse
import shutil
import time
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--isolated-port', type=int, required=True)
parser.add_argument('--engine', choices=['webkit', 'chromium'], default='chromium')
args = parser.parse_args()
url = f'http://127.0.0.1:{args.isolated_port}/'
root = '/scripts/extensions/third-party/snapshot/'
sizes = [(320,568),(375,667),(390,844),(430,932),(844,390),(375,200),(600,600),
         (768,1024),(1024,768),(1280,800),(2560,1080)]


def exercise(page):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(12000)
    page.goto(url, wait_until='domcontentloaded', timeout=60000)
    page.locator('#chrono-shadow-host').wait_for(state='attached',timeout=60000)
    page.evaluate("""async base => {
      window.chrono = await import(base + 'api.js');
      window.skin = await import(base + 'skin.js');
      window.shadow = document.querySelector('#chrono-shadow-host').shadowRoot;
    }""", root)
    page.wait_for_function('chrono.isIdbHydrated() && !document.querySelector("#loader")?.offsetHeight')
    page.wait_for_timeout(500)
    print('host ready',page.evaluate('chrono.Host.listWorldbooks().length'),errors)
    page.keyboard.press('Alt+s')
    page.locator('#snap-save-new-btn').click()
    page.locator('#snap-ss-name').fill('Chrono <A> & B')
    page.locator('#snap-ss-confirm-btn').click()
    page.locator('[data-snap-apply]').first.wait_for()
    print('saved',page.evaluate('chrono.loadStore().snapshots.map(s=>s.name)'))
    assert page.evaluate('chrono.loadStore().snapshots.some(s=>s.name==="Chrono <A> & B")')
    page.locator('[data-snap-apply]').first.click()
    page.wait_for_function('chrono.loadStore().historyStack.length > 0 && !chrono.getIsApplyingSnapshot()')
    page.locator('#snap-open-history-btn').click()
    page.locator('[data-history-restore]').first.wait_for()
    print('history',page.locator('#snap-sub-body').inner_text()[:100])
    page.locator('[data-history-restore]').first.click()
    page.get_by_text('已回到所选记录', exact=True).wait_for()
    print('restore',page.locator('#snap-toast-stack').inner_text()[:180])
    page.locator('#snap-sub-back-btn').click()
    page.locator('#snap-save-new-btn').wait_for()
    for button in ['skin','settings','migration']:
        page.locator('#snap-open-'+button+'-btn').click()
        page.locator('#snap-sub-back-btn').wait_for()
        print(button,page.locator('#snap-sub-head').inner_text()[:40])
        page.locator('#snap-sub-back-btn').click()
    page.evaluate("chrono.loadStore().settings.defaultOpenMode='mini'")
    page.keyboard.press('Alt+s')
    page.locator('#chrono-floating-ball').tap()
    panel=page.locator('#snap-quick-switcher.is-open')
    panel.wait_for()
    panel.locator('[data-qs-action="history"]').click()
    panel.locator('[data-qs-history-id]').first.wait_for()
    for width,height in sizes:
        page.set_viewport_size({'width':width,'height':height})
        page.wait_for_timeout(350)
        box=panel.bounding_box()
        print(width,height,box)
        assert box['x']>=-1 and box['y']>=-1
        assert box['x']+box['width']<=width+1 and box['y']+box['height']<=height+1
    page.keyboard.press('Alt+s')
    page.locator('#chrono-floating-ball').tap()
    panel.locator('[data-qs-kind]').first.wait_for()
    assert not panel.locator('[data-qs-history-id]').count()
    page.keyboard.press('Alt+s')
    page.keyboard.press('Alt+s')
    page.locator('#snap-open-history-btn').click()
    page.locator('[data-history-clear]').click()
    page.locator('[data-history-clear]').click()
    page.wait_for_function('!chrono.loadStore().historyStack.length')
    assert page.locator('[data-history-clear]').is_disabled()
    assert not page.locator('#snap-open-history-btn').count()
    # This fixture is disposable. Restore its original heavy data after the IDB stress probe.
    result = page.evaluate("""async base => {
      const db = await import(base + 'chrono-db.js');
      const store = chrono.loadStore();
      const original = structuredClone(store);
      try {
        const large = structuredClone(store);
        large.snapshots = Array.from({length:500}, (_,i)=>({...structuredClone(store.snapshots[0]),id:String(i)}));
        large.activeSnapshotId='499';
        const start=performance.now();
        const writes=Array.from({length:50},()=>db.saveHeavyStoreToIdb(large));
        const results=await Promise.all(writes);
        if(results.some(r=>!r.ok)) throw Error('IDB write failed');
        const loaded=await db.loadHeavyStoreFromIdb();
        if(loaded.snapshots.length!==500 || loaded.activeSnapshotId!=='499') throw Error('IDB mismatch');
        return {snapshots:loaded.snapshots.length,writes:writes.length,ms:performance.now()-start};
      } finally {
        if(!(await db.saveHeavyStoreToIdb(original)).ok) throw Error('IDB fixture reset failed');
      }
    }""", root)
    print('real IDB',result)
    result = page.evaluate("""async () => {
      const store=chrono.loadStore(), before=structuredClone(store.historyStack);
      try {
        store.historyStack=[{id:'smoke',state:{kind:'quick-snapshot',worldbooks:{}}}];
        const replies=await Promise.all(Array.from({length:50},()=>chrono.restoreHistoryEntryById(store,'smoke',{keepHistory:false})));
        if(replies.filter(r=>r.busy).length!==49 || replies.filter(r=>r.ok).length!==1) throw Error('restore lock failed');
        return {attempts:50,busy:49,restored:1};
      } finally {store.historyStack=before;chrono.persistStore(store);}
    }""")
    print('real restore gate',result)
    assert not errors, errors
    print('PASS',args.engine,'elapsed',round(time.monotonic()-started,2))


with sync_playwright() as p:
    engine=getattr(p,args.engine)
    exe=shutil.which('chromium') if args.engine=='chromium' else engine.executable_path
    browser=engine.launch(executable_path=exe)
    print(args.engine,browser.version)
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True)
    started=time.monotonic()
    try:
        exercise(page)
    except Exception:
        print(page.evaluate("document.querySelector('#chrono-shadow-host')?.shadowRoot.innerText || document.querySelector('#chrono-shadow-host')?.shadowRoot.querySelector('.snap-root')?.innerText.slice(-500)"))
        raise
    finally:
        browser.close()
