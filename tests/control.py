"""Run the lesson and check the lamp in the published Editor."""
import http.server
import threading
from pathlib import Path
from urllib.parse import unquote
from playwright.sync_api import sync_playwright, expect

server=http.server.ThreadingHTTPServer(('127.0.0.1',0),http.server.SimpleHTTPRequestHandler)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"])
    page=browser.new_page(locale='ja-JP')
    for width in (375,1366):
        page.set_viewport_size({'width':width,'height':850})
        page.goto('http://127.0.0.1:%d/docs/control/' % server.server_port)
        page.click('#all')
        expect(page.locator('#lamp')).to_contain_text('切替 6 回')
        page.locator('#band').fill('5')
        page.click('#all')
        expect(page.locator('#lamp')).to_contain_text('切替 4 回')
        page.click('#measure')
        expect(page.locator('#measure')).to_be_enabled(timeout=15000)
        times=page.locator('#measured').inner_text().splitlines()
        print('timer',width,times,flush=True)
        assert len(times)==8 and any(float(s.split()[1])>0 for s in times)
        page.click('#run')
        expect(page.locator('#result')).to_contain_text('未実測')
        page.select_option('#capacity','2')
        page.fill('#counts','1 0 1 0 1 0 1 0 1 0 1 0')
        page.click('#run')
        expect(page.locator('#result')).to_contain_text('実測−モデル 0.50人')
        with page.expect_download() as save:
            page.click('#save')
        data=save.value.path().read_text()
        assert '端末タイマー' in data and '模擬照明' in data and 'カメラ入力' not in data
        assert page.evaluate('document.documentElement.scrollWidth')<=width
    page.click('#start')
    expect(page.locator('#camera')).to_contain_text('カメラ計測中',timeout=12000)
    page.evaluate("window.track=document.getElementById('video').srcObject.getVideoTracks()[0]")
    page.click('#stop')
    assert page.evaluate("track.readyState")== 'ended'
    print('synthetic video stream released',flush=True)
    editor=page.locator('a.go').get_attribute('href')
    url=unquote(editor.split('project_url=')[1])
    page.route(url+'*',lambda r:r.fulfill(path=Path('docs/control/lamp.sb3').resolve(),
                                         content_type='application/octet-stream'))
    page.goto(editor,wait_until='domcontentloaded',timeout=90000)
    page.wait_for_function("()=>window.vm?.runtime?.getTargetForStage()?.variables.output",timeout=90000)
    for band,expected in [(5,'1111110010'),(0,'1101100010')]:
        page.evaluate('window.vm.greenFlag()')
        page.wait_for_function('()=>!window.vm.runtime.threads.some(t=>!t.updateMonitor)')
        page.evaluate("b=>{window.vm.runtime.getTargetForStage().variables['幅'].value=b}",band)
        for i in range(11):
            page.evaluate("()=>{window.vm.runtime.startHats('event_whenkeypressed',{KEY_OPTION:'space'})}")
            page.wait_for_function('()=>!window.vm.runtime.threads.some(t=>!t.updateMonitor)')
            if i==4:
                assert page.evaluate("window.vm.runtime.getTargetForStage().variables['状態'].value")=='欠測・維持'
        out=page.evaluate("window.vm.runtime.getTargetForStage().variables.output.value.join('')")
        print(band,out,flush=True)
        assert out==expected
    browser.close()
