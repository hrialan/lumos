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
    context=browser.new_context(service_workers='block')
    context.route('**/*',intercept)
    p=context.new_page()
    p.set_default_timeout(5000)
    p.on('console',lambda msg: print(msg.text) if msg.type=='error' else None)
    with p.expect_request(endpoint+'?*'):
        p.goto(base+'?test=fictif',referer='https://example.org/fictif')
    p.click('#albums')
    p.click('#photos')
    p.fill('#query','fictif')
    p.set_input_files('#files',Path('public/icon-192.png'))
    p.wait_for_selector('.card')
    assert len(requests)==2, [r.url for r in requests]
    assert all(not r.headers.get('referer') for r in requests)
    hit=requests[1]
    params=parse_qs(urlsplit(hit.url).query)
    assert params['p']==['/lumos/'] and params['t']==['Lumos']
    assert set(params)<={'p','t','rnd','b'} and not hit.post_data
    print(engine.name, 'OK',params)
    browser.close()
