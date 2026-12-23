"""Run the lesson and check the library in the published Editor."""
import http.server
import threading
from pathlib import Path
from urllib.parse import unquote
from playwright.sync_api import sync_playwright, expect

server=http.server.ThreadingHTTPServer(('127.0.0.1',0),http.server.SimpleHTTPRequestHandler)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    page=browser.new_page(locale='ja-JP')
    for width in (375,1366):
        page.set_viewport_size({'width':width,'height':850})
        page.goto('http://127.0.0.1:%d/docs/library/' % server.server_port)
        expect(page.locator('#clean')).to_be_enabled()
        expect(page.locator('#rows tr')).to_have_count(10)
        page.click('#clean')
        expect(page.locator('#summary')).to_contain_text('-0.250')
        page.check('#omit')
        expect(page.locator('#summary')).to_contain_text('0.931')
        page.check('#short')
        expect(page.locator('#prediction')).to_contain_text('外挿')
        for name,value in zip(['count','known','sum'],'327'):
            page.fill('#'+name,value)
        page.click('#check button')
        expect(page.locator('#answer')).to_contain_text('一致！')
        page.select_option('#key','B3')
        expect(page.locator('#lookup')).to_contain_text('L03、L07')
        expect(page.locator('#answer')).to_have_text('')
        expect(page.locator('body')).not_to_contain_text('SQLite')
        assert page.evaluate('document.documentElement.scrollWidth')<=width
    print('lesson OK',flush=True)
    editor=page.locator('a.go').get_attribute('href')
    url=unquote(editor.split('project_url=')[1])
    page.route(url+'*',lambda r:r.fulfill(path=Path('docs/library/library.sb3').resolve(),
                                         content_type='application/octet-stream'))
    page.goto(editor,wait_until='domcontentloaded',timeout=90000)
    page.wait_for_function("()=>window.vm?.runtime?.getTargetForStage()?.variables.件数",timeout=90000)
    import json
    page.evaluate('window.vm.greenFlag()')
    idle='()=>!window.vm.runtime.threads.some(t=>!t.updateMonitor)'
    page.wait_for_function(idle)
    answers=json.loads(Path('docs/library/answers.json').read_text())
    for expected in answers+[answers[0]]:
        page.evaluate("()=>{window.vm.runtime.startHats('event_whenkeypressed',{KEY_OPTION:'space'})}")
        page.wait_for_function(idle)
        actual=page.evaluate("()=>['検索ID','書名','件数','既知','合計日数'].map(k=>window.vm.runtime.getTargetForStage().variables[k].value)")
        print(actual,flush=True)
        assert actual==expected
    browser.close()
