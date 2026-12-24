"""Simule deux déploiements pendant une capture puis une modification."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from shutil import copytree
from tempfile import TemporaryDirectory
from threading import Thread
from playwright.sync_api import sync_playwright, expect


class Server(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def wait_until(condition):
    for _ in range(120):
        try:
            if page.evaluate(condition):
                return
        except Exception as error:
            if 'context was destroyed' not in str(error):
                raise
        page.wait_for_timeout(100)
    raise AssertionError(condition)


def deploy(version):
    worker = Path('public/sw.js').read_text()
    html = Path('public/index.html').read_text()
    (root/'index.html').write_text(html.replace('<title>', f'<title>{version} '))
    (root/'sw.js').write_text(worker.replace("prefix+'v1'", f"prefix+'{version}'"))
    page.evaluate("""() => {
        window.changed = false
        navigator.serviceWorker.addEventListener('controllerchange', () => window.changed=true, {once:true})
        window.dispatchEvent(new Event('online'))
    }""")
    wait_until('window.changed')
    # Attendre au-delà du délai de rechargement automatique.
    page.wait_for_timeout(2600)


with TemporaryDirectory() as tmp, sync_playwright() as pw:
    root = copytree('public', Path(tmp)/'lumos')
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Server, directory=tmp))
    Thread(target=server.serve_forever, daemon=True).start()
    engine = pw.webkit if os.getenv('WEBKIT') else pw.chromium
    browser = engine.launch()
    page = browser.new_page(is_mobile=True, has_touch=True, user_agent='iPhone')
    page.set_default_timeout(12000)
    page.goto(f'http://127.0.0.1:{server.server_port}/lumos/')
    wait_until('!!navigator.serviceWorker.controller')
    page.wait_for_selector('.empty')
    with page.expect_file_chooser() as picker:
        page.click('#capture')
    deploy('version2')
    assert page.title().startswith('Lumos')
    picker.value.set_files(Path('public/icon-180.png'))
    page.wait_for_selector('.card')
    wait_until("document.title.startsWith('version2')")
    page.click('.card')
    page.fill('#title','Test de conservation')
    deploy('version3')
    assert page.title().startswith('version2')
    expect(page.locator('#title')).to_have_value('Test de conservation')
    page.click('#save')
    wait_until("document.title.startsWith('version3')")
    expect(page.locator('.card')).to_contain_text('Test de conservation')
    # Forcer une actualisation sans changer le script du worker.
    page.click('#settings')
    expect(page.locator('.version-row')).to_contain_text('Version dev')
    html = (root/'index.html').read_text().replace('content="dev"', 'content="1.0.40"')
    (root/'index.html').write_text(html)
    with page.expect_navigation():
        page.click('#force-update')
    expect(page.locator('.card')).to_contain_text('Test de conservation')
    page.click('#settings')
    expect(page.locator('.version-row')).to_contain_text('Version 1.0.40')
    page.screenshot(path='/tmp/lumos-version.png')
    keys=page.evaluate('caches.keys()')
    assert len(keys)==1 and keys[0].startswith('lumos-shell-version3-'), keys
    # Une ressource manquante doit empêcher le remplacement de la version fonctionnelle.
    (root/'keys.svg').rename(root/'absente.svg')
    page.click('#force-update')
    expect(page.locator('#update-status')).to_contain_text('impossible',timeout=15000)
    page.context.set_offline(True)
    page.reload()
    expect(page.locator('.card')).to_contain_text('Test de conservation')
    page.click('#settings')
    expect(page.locator('.version-row')).to_contain_text('Version 1.0.40')
    page.click('#force-update')
    expect(page.locator('#update-status')).to_contain_text('connexion')
    assert keys[0] in page.evaluate('caches.keys()')
    print(engine.name, 'OK')
    browser.close()
    server.shutdown()
