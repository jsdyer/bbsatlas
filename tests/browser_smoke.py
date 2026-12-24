"""Exercise real controls at a project subpath, offline except for a local server."""
import csv
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import tempfile
import threading
import shutil

from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]

class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass


def visit(browser,url,width):
    page=browser.new_page(viewport={'width':width,'height':930},accept_downloads=True)
    page.set_default_timeout(15000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    def fits():
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
    page.goto(url)
    expect(page.locator('#aNumbers')).to_have_text('524 → 49')
    expect(page.locator('#bNumbers')).to_have_text('31 → 6')
    expect(page.locator('#chart path')).to_have_count(2)
    fits()
    page.screenshot(path=ROOT/'browser-checks'/f'home-{width}.png')
    page.get_by_role('button',name='BC split',exact=True).click()
    expect(page.locator('#bNumbers')).to_have_text('0 → 102')
    page.locator('#scale').check()
    expect(page.locator('#unit')).to_contain_text('peak')
    page.locator('#earlier').click()
    expect(page.locator('#bVal')).to_contain_text('122')
    page.click('#asEnd')
    expect(page.locator('#bNumbers')).to_have_text('0 → 122')
    fits()
    page.select_option('#kind','city')
    page.fill('#search','Langley')
    page.get_by_role('button',name='Use Langley, BC as A').click()
    expect(page.locator('#aNumbers')).to_contain_text('6 →')
    page.fill('#search','not-a-city-0099')
    expect(page.locator('#total')).to_have_text('No matches')
    page.select_option('#kind','zone')
    page.get_by_role('button',name='Global peak',exact=True).click()
    expect(page.locator('#bNumbers')).to_contain_text('— →')
    expect(page.locator('#aNumbers')).to_have_text('938 → 35,121')
    fits()
    page.get_by_role('button',name='Compare both trends').click()
    expect(page.locator('#aNumbers')).to_contain_text('15,060')
    expect(page.locator('#crossover')).to_contain_text('2016')
    page.select_option('#networkYear',label='Dec 29, 1995')
    expect(page.locator('#nodeTotal')).to_have_text('35,121')
    page.goto(url+'#a=cityhalifaxns&b=area902&from=1995&to=1999&scale=peak')
    expect(page.locator('#aNumbers')).to_have_text('5 → 0')
    expect(page.locator('#scale')).to_be_checked()
    with page.expect_download() as download:
        page.click('#csv')
    with download.value.path().open() as f:
        rows=list(csv.reader(f))
    assert rows[0][1]=='Halifax, NS'
    assert next(r for r in rows if r[0]=='1995-12-29')[1:3]==['5','31']
    assert len(rows)==1+len(json.loads((ROOT/'dist/data/nodes.json').read_text())['dates'])
    page.locator('#table summary').click()
    fits()
    assert not errors,errors
    page.close()
    print('Passed at',width,flush=True)


def main():
    (ROOT/'browser-checks').mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as work:
        shutil.copytree(ROOT/'dist',Path(work)/'bbsatlas')
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=work))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
                for width in (1280,740,390,320):
                    visit(browser,'http://127.0.0.1:%d/bbsatlas/'%server.server_port,width)
                browser.close()
        finally:
            server.shutdown()
            server.server_close()


if __name__=='__main__':
    main()
