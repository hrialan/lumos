"""Simule GitHub Pages et intercepte toutes les requêtes, y compris GoatCounter."""
import os
import sys
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import sync_playwright

base='https://hrialan.github.io/lumos/'
endpoint='https://hrialan-lumos.goatcounter.com/count'
script=Path(sys.argv[1]).read_bytes()
requests=[]

def intercept(route):
    req=route.request
    url=req.url
    if url.startswith("blob:"):
        return route.continue_()
    if url.startswith(base):
        name=urlsplit(url).path.removeprefix('/lumos/') or 'index.html'
        return route.fulfill(path=Path('public')/name)
    requests.append(req)
    if url=='https://gc.zgo.at/count.v5.js':
        return route.fulfill(body=script,content_type='application/javascript',
                             headers={'Access-Control-Allow-Origin':'*'})
    if url.startswith(endpoint+'?'):
        return route.fulfill(status=204)
    route.abort()

with sync_playwright() as w:
    engine=w.webkit if os.getenv('WEBKIT') else w.chromium
    browser=engine.launch()
    context=browser.new_context(service_workers='block',user_agent='iPhone')
    context.route('**/*',intercept)
    p=context.new_page()
    p.set_default_timeout(5000)
    p.on('console',lambda msg: print(msg.text) if msg.type=='error' else None)
    with p.expect_request(endpoint+'?*'):
        p.goto(base+'?test=fictif',referer='https://example.org/fictif')
    p.click('#help')
    p.click('#ok')
    p.click('#settings')
    p.click('#install-info')
    p.click('#ok')
    p.click('#close')
    p.click('#duration')
    p.select_option('#default','7')
    p.click('#ok')
    p.click('#albums')
    p.click('#new')
    p.fill('#name','Album fictif')
    p.click('#create')
    p.wait_for_selector('#manage')
    p.click('#photos')
    p.fill('#query','fictif')
    p.fill('#query','fictif modifié')
    p.fill('#query','')
    pic=Path('public/icon-192.png')
    with p.expect_file_chooser() as picker:
        p.click('#capture')
    picker.value.set_files(pic)
    p.wait_for_selector('.card')
    p.click('.card')
    p.fill('#note','note fictive')
    p.click('#save')
    p.wait_for_selector('dialog',state='hidden')
    p.click('.card')
    with p.expect_download():
        p.click('#download')
    p.click('#delete')
    p.click('#no')
    p.click('#delete')
    p.click('#yes')
    p.wait_for_selector('.empty')
    with p.expect_request('**/count?p=photo_import*'):
        p.set_input_files('#files',[pic,pic])
    p.wait_for_selector('.card')
    expected=['help_open','install_guide','retention_changed','album_created','search',
              'camera_open','photo_saved','photo_export','photo_deleted','photo_import']
    assert all(not r.headers.get('referer') for r in requests)
    hits=[]
    for req in requests[1:]:
        assert req.url.startswith(endpoint+'?') and not req.post_data
        params=parse_qs(urlsplit(req.url).query)
        assert not set(params)-{'p','e','t','rnd','b'}
        if 'e' in params:
            assert params['e']==['true'] and 't' not in params
            hits.extend(params['p'])
        else:
            assert params['p']==['/lumos/'] and params['t']==['Lumos']
    assert sorted(hits)==sorted(expected) and len(requests)==12, hits
    print(engine.name, 'OK',hits)
    browser.close()
