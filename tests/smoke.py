"""Lancer à la racine avec Playwright et Chromium installés."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from pathlib import Path
import os
from threading import Thread
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='public'))
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as w, TemporaryDirectory() as temp:
    webkit=os.environ.get("WEBKIT")
    browser=w.webkit.launch() if webkit else w.chromium.launch(args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    context=browser.new_context(is_mobile=True,has_touch=True)
    if webkit:
        context.add_init_script("""Object.defineProperty(navigator,'mediaDevices',{value:{
          getUserMedia:async()=>{
            const canvas=document.createElement('canvas')
            const ctx=canvas.getContext('2d')
            setInterval(()=>ctx.fillRect(0,0,50,50),100)
            return canvas.captureStream(10)
          }
        }})""")
    p=context.new_page()
    p.set_default_timeout(5000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    external=[]
    p.on('request',lambda r: external.append(r.url) if r.url.startswith('http') and not r.url.startswith(url) else None)
    p.goto(url)
    p.wait_for_selector('.empty')
    for width in [1280,768,320,390]:
        p.set_viewport_size(dict(width=width,height=844))
        p.screenshot(path=f'/tmp/lumos-{width}.png')
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
    p.evaluate('navigator.serviceWorker.ready')
    p.wait_for_function('!!navigator.serviceWorker.controller')
    context.set_offline(True)
    p.reload()
    p.wait_for_selector('.empty')
    click=p.click
    expect(p.locator('#duration')).to_contain_text('3 jours')
    click('#duration')
    p.select_option('#default','0.125')
    click('#ok')
    expect(p.locator('#duration')).to_contain_text('3 h')
    click('#capture')
    click('.shutter')
    p.wait_for_selector('.card')
    click('.card')
    p.fill('#title','Clés')
    p.fill('#place','Bureau')
    p.locator('.preview').evaluate('img=>img.decode()')
    assert p.locator('.preview').bounding_box()['height']>0
    p.screenshot(path='/tmp/lumos-detail.png')
    click('#zoom')
    click('#return')
    expect(p.locator('#title')).to_have_value('Clés')
    p.select_option('#days','30')
    p.select_option('#group','new')
    p.fill('#name','Test')
    click('#create')
    click('#save')
    p.wait_for_selector('dialog',state='hidden')
    click('#find')
    p.fill('#query','cles bureau')
    assert p.locator('.card').count()==1
    p.fill('#query','perdu')
    assert not p.locator('.card').count()
    click('#albums')
    click('.card')
    pic=Path('public/icon-192.png')
    p.set_input_files('#files',[pic,pic])
    expect(p.locator('.card')).to_have_count(3)
    with p.expect_download() as download: click('#export')
    with ZipFile(download.value.path()) as z:
        assert len(z.namelist())==3 and z.testzip() is None
        assert sum(z.read(n)==pic.read_bytes() for n in z.namelist())==2
    click('.card:first-child')
    with p.expect_download() as single: click('#download')
    assert single.value.path().read_bytes()==pic.read_bytes()
    click('#delete')
    click('#yes')
    expect(p.locator('.card')).to_have_count(2)
    p.evaluate("""async()=>{const db=await import('./db.js')
        const {live}=await db.snapshot()
        const target=live.find(p=>!p.title)
        window.expired=target.id
        await db.patchPhoto(target.id,{expires:Date.now()+250})
        document.dispatchEvent(new Event('visibilitychange'))
    }""")
    expect(p.locator('.card')).to_have_count(1)
    assert p.evaluate("async()=>!(await (await import('./db.js')).read('originals',window.expired))")
    p.reload()
    p.wait_for_selector('.card')
    assert 'Clés' in p.inner_text('.card')
    p.evaluate("""async()=>{const db=await import('./db.js')
        const {live}=await db.snapshot()
        await db.patchPhoto(live[0].id,{expires:Date.now()-1})}""")
    p.reload()
    p.wait_for_selector('.empty')
    assert p.evaluate("async()=>!(await (await import('./db.js')).snapshot()).groups.length")
    expect(p.locator('#duration')).to_contain_text('3 h')
    click('#settings')
    assert p.locator('#default option').count()==34
    click('#ok')
    assert not external,external
    assert not errors,errors
    print('OK')
    browser.close()
server.shutdown()
