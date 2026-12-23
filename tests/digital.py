"""Run the lesson and check each step of the block model in the published Editor."""
import http.server
import threading
from pathlib import Path
from urllib.parse import unquote
from playwright.sync_api import sync_playwright, expect

server=http.server.ThreadingHTTPServer(('127.0.0.1',0),http.server.SimpleHTTPRequestHandler)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(locale='ja-JP')
    for width in (375,1366):
        page.set_viewport_size({'width':width,'height':850})
        page.goto('http://127.0.0.1:%d/docs/digital/' % server.server_port)
        expect(page.locator('#encoded')).to_contain_text('4 バイト')
        page.select_option('#depth','1')
        expect(page.locator('#size')).to_contain_text('256 バイト')
        page.check('#silence')
        expect(page.locator('#bytes')).to_contain_text('PCM 8000')
        assert page.locator('#truth tr').count()==8
        for i in range(4):
            page.click('#next')
        expect(page.locator('#cpu tr').last).to_contain_text('HALT')
        page.fill('#a','17')
        expect(page.locator('#next')).to_be_disabled()
        assert page.evaluate('document.documentElement.scrollWidth')<=width
    editor=page.locator('a.go').get_attribute('href')
    url=unquote(editor.split('project_url=')[1])
    page.route(url+'*',lambda r:r.fulfill(path=Path('docs/digital/cpu.sb3').resolve(),
                                         content_type='application/octet-stream'))
    page.goto(editor,wait_until='domcontentloaded',timeout=90000)
    page.wait_for_function("()=>window.vm?.runtime?.getTargetForStage()?.variables.PC",timeout=90000)
    for key in range(6):
        page.evaluate("""n=>{if(n)window.vm.runtime.startHats('event_whenkeypressed',{KEY_OPTION:'space'});
          else window.vm.greenFlag()}""",key)
        page.wait_for_function('()=>!window.vm.runtime.threads.some(t=>!t.updateMonitor)')
        state=page.evaluate("""()=>{const v=window.vm.runtime.getTargetForStage().variables;
          return [+v.PC.value,+v.R.value,+v.C.value,v.mem.value.map(Number)]}""")
        print(key,state,flush=True)
        assert state==[min(key+1,5),[0,9,1,1,1,1][key],int(key>=2),[9,8,int(key>=3)]]
    browser.close()
