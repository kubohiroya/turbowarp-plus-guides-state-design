"""Exercise the actual Editor, serving only the proposed SB3 from the checkout."""
from pathlib import Path
from urllib.parse import quote
from playwright.sync_api import sync_playwright, expect

base = 'https://kubohiroya.github.io/turbowarp-plus-'
project = base+'guides-state-design/algorithms/observe.sb3'
editor = base+'editor/editor.html?lang=ja&screen=editor&project_url='+quote(project,safe='')


def play(page, mode):
    page.evaluate("""key=>{window.vm.runtime.startHats('event_whenkeypressed',{KEY_OPTION:key})}""",str(mode))
    page.wait_for_function("n=>Number(window.vm.runtime.getTargetForStage().variables['方式'].value)===n",arg=mode)
    page.evaluate("window.vm.greenFlag()")
    page.wait_for_function("()=>!window.vm.runtime.threads.some(t=>!t.updateMonitor)")
    return page.evaluate("""()=>{const v=window.vm.runtime.getTargetForStage().variables;
       return [+v['位置'].value,+v['比較回数'].value,JSON.parse(v['配列'].value)]}""")


with sync_playwright() as pw:
    browser = pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(locale='ja-JP',viewport={'width':1440,'height':900})
    page.set_default_timeout(30000)
    page.on('pageerror',lambda e:print('page error',str(e)[:200],flush=True))
    page.route(project+'*',lambda r:r.fulfill(path=Path(__file__).resolve().parents[1]/'docs/algorithms/observe.sb3',
                                                content_type='application/octet-stream'))
    page.goto(editor,wait_until='domcontentloaded',timeout=90000)
    # An official extension opens without a review, however old its version; a review would wait here.
    page.wait_for_function("()=>window.vm?.runtime?.getTargetForStage()?.variables['方式']",timeout=90000)
    expected = [[3,4,[3,1,3,2]],[1,1,[1,2,3,3]],[-1,6,[1,2,3,3]]]
    for n,result in enumerate(expected,1):
        value = play(page,n)
        print('baseline',n,value,flush=True)
        assert value == result
    # コード → データ構造の観察 → 引出しで表示
    page.get_by_text('コード',exact=True).first.click()
    page.locator('.tw-edit-menu__command',has_text='データ構造の観察').click()
    page.get_by_text('引出しで表示',exact=True).click()
    panel = page.locator('#tw-operation-history')
    panel.locator('#name').fill('A')
    for n,result in enumerate(expected,1):
        panel.locator('#record').click()
        expect(panel.locator('#record')).to_have_text('記録終了')
        assert play(page,n)==result
        panel.locator('#record').click()
        events = panel.locator('#events option')
        print('events',n,events.all_text_contents(),flush=True)
        assert events.count() >= [6,3,17][n-1]
        panel.get_by_role('tab',name='履歴',exact=True).click()
        panel.locator('#events').select_option(index=1)
        expect(panel.locator('#seek')).to_have_value('1')
        panel.locator('#play').click()
        expect(panel.locator('#play')).to_have_text('一時停止')
        expect(panel.locator('#seek')).to_have_value(str(events.count()-1),timeout=22000)
        expect(panel.locator('#play')).to_have_text('再生')
    browser.close()
