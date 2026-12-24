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
    context=browser.new_context(is_mobile=True,has_touch=True,user_agent='Mozilla/5.0 (iPhone) Mobile Safari',viewport={'width':390,'height':844})
    p=context.new_page()
    p.set_default_timeout(5000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    external=[]
    p.on('request',lambda r: external.append(r.url) if r.url.startswith('http') and not r.url.startswith(url) else None)
    p.goto(url)
    p.wait_for_selector('.empty')
    for width,height in [(320,568),(375,667),(390,740)]:
        p.set_viewport_size(dict(width=width,height=height))
        expect(p.locator('#install')).to_be_in_viewport(ratio=1)
        p.locator('#capture').click(trial=True)
    for width in [1280,768,320,390]:
        p.set_viewport_size(dict(width=width,height=844))
        p.screenshot(path=f'/tmp/lumos-{width}.png')
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
    expect(p.locator('#install')).to_be_visible()
    expect(p.locator('#capture')).to_be_in_viewport()
    p.click('#install-guide')
    expect(p.locator('.steps')).to_contain_text('Safari')
    p.click('#ok')
    expect(p.locator('#install')).to_be_hidden()
    p.evaluate('navigator.serviceWorker.ready')
    p.wait_for_function('!!navigator.serviceWorker.controller')
    context.set_offline(True)
    p.reload()
    p.wait_for_selector('.empty')
    expect(p.locator('#install')).to_be_hidden()
    click=p.click
    expect(p.locator('#photos')).to_have_text('Rappels')
    expect(p.locator('.brand img')).to_have_attribute('src','logo.svg')
    click('#help')
    expect(p.locator('#heading')).to_have_text('À quoi sert Lumos ?')
    expect(p.locator('.local')).to_contain_text('stockées localement')
    expect(p.locator('.local')).to_contain_text('pas disponibles sur tes autres appareils')
    for img in p.locator('img').all():
        img.evaluate('el=>el.decode()')
    p.screenshot(path='/tmp/lumos-help.png')
    click('#ok')
    expect(p.locator('#duration')).to_contain_text('3 jours')
    click('#duration')
    p.select_option('#default','0.125')
    click('#ok')
    expect(p.locator('#duration')).to_contain_text('3 h')
    with p.expect_file_chooser() as picker:
        click('#capture')
    native=picker.value
    assert native.element.get_attribute('capture')=='environment'
    assert not native.is_multiple()
    assert p.locator('video').count()==0
    native.set_files(Path('public/icon-180.png'))
    p.wait_for_selector('.card')
    click('#privacy')
    click('#about')
    expect(p.locator('#heading')).to_have_text('À quoi sert Lumos ?')
    expect(p.locator('.uses')).to_contain_text('Faire l’état des lieux d’un logement ou d’une voiture de location')
    p.locator('.uses img').last.evaluate('el=>el.decode()')
    click('#ok')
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
    p.select_option('#albumDays','30')
    click('#create')
    expect(p.locator('#days')).to_be_hidden()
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
    assert p.evaluate('''async()=>{const db=await import('./db.js')
        const {live,groups:[a]}=await db.snapshot()
        return a.expires-a.created===30*db.day && live.every(p=>p.expires===Math.min(a.expires,p.created+30*db.day))
    }''')
    click('#duration')
    p.select_option('#albumDays','7')
    click('#apply')
    p.wait_for_selector('dialog',state='hidden')
    assert p.evaluate('''async()=>{const db=await import('./db.js')
        const {live,groups:[a]}=await db.snapshot()
        return a.expires-a.created===7*db.day && live.every(p=>p.expires===a.expires)
    }''')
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
    click('#photos')
    expect(p.locator('#duration')).to_contain_text('3 h')
    p.set_input_files('#files',[pic])
    expect(p.locator('.card')).to_have_count(3)
    p.evaluate("""async()=>{const db=await import('./db.js')
        const {live,groups:[album]}=await db.snapshot()
        const target=live.find(p=>!p.album)
        if(target.expires-target.created!==3*3600000) throw Error()
        window.expired=live.filter(p=>p.album).map(p=>p.id)
        await db.changeAlbumExpiry(album.id,Date.now()+350)
        document.dispatchEvent(new Event('visibilitychange'))
    }""")
    expect(p.locator('.card')).to_have_count(1)
    assert p.evaluate("""async()=>{const db=await import('./db.js')
        for(const id of window.expired) if(await db.read('originals',id)) return false
        return !(await db.snapshot()).groups.length
    }""")
    p.reload()
    p.wait_for_selector('.card')
    p.evaluate("""async()=>{const db=await import('./db.js')
        const {live}=await db.snapshot()
        const target=live[0]
        await db.patchPhoto(target.id,{expires:Date.now()-1})}""")
    p.reload()
    p.wait_for_selector('.empty')
    assert p.evaluate("async()=>!(await (await import('./db.js')).snapshot()).groups.length")
    expect(p.locator('#duration')).to_contain_text('3 h')
    assert not p.locator('#settings').count()
    click('#privacy')
    assert p.locator('#default option').count()==34
    click('#ok')
    assert not external,external
    assert not errors,errors
    for installed in (True,False):
        other=browser.new_context(is_mobile=True,has_touch=True,viewport={'width':390,'height':844},user_agent='iPhone' if installed else 'Android')
        if installed:
            other.add_init_script("Object.defineProperty(navigator,'standalone',{value:true})")
        page=other.new_page()
        page.goto(url)
        page.wait_for_selector('.empty')
        if installed:
            expect(page.locator('#install')).to_be_hidden()
        else:
            page.click('#install-guide')
            expect(page.locator('.steps')).to_contain_text('Chrome')
            page.click('#ok')
            page.reload()
            page.wait_for_selector('.empty')
            expect(page.locator('#install')).to_be_hidden()
            with page.expect_file_chooser() as picker:
                page.click('#capture')
            assert picker.value.element.get_attribute('capture')=='environment'
            picker.value.set_files(Path('public/icon-180.png'))
            page.wait_for_selector('.card')
        other.close()
    desktop=browser.new_context()
    if webkit:
        desktop.add_init_script("""Object.defineProperty(navigator,'mediaDevices',{value:{
      getUserMedia:async()=>{
        const canvas=document.createElement('canvas')
        const ctx=canvas.getContext('2d')
        setInterval(()=>ctx.fillRect(0,0,50,50),100)
        return canvas.captureStream(10)
      }
    }})""")
    page=desktop.new_page()
    page.goto(url)
    page.wait_for_selector('.empty')
    page.click('#capture')
    page.click('.shutter')
    page.wait_for_selector('.card')
    desktop.close()
    print('OK')
    browser.close()
server.shutdown()
