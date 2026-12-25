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
    page.goto(url+'#board=1997&code=613')
    expect(page.locator('#boardLead')).to_contain_text('688 of 6,166')
    expect(page.locator('#rankTitle')).to_have_text('613 · 1997 · #1')
    expect(page.locator('#rankResult')).to_have_text('141 listings')
    expect(page.locator('#rankCompare')).to_contain_text('222 listings')
    expect(page.locator('#board')).to_be_focused()
    assert page.locator('#board').bounding_box()['y'] < 50
    assert page.locator('#boardFile').get_attribute('href').endswith('/1997/nodelist.360')
    fits()
    page.locator('#board').screenshot(path=ROOT/'browser-checks'/f'ranking-{width}.png')
    with page.expect_download() as download:
        page.click('#boardCSV')
    with download.value.path().open() as f:
        rows=list(csv.DictReader(f))
    assert len(rows)==196
    assert [r['area_code'] for r in rows[:6]]==['613','604','905','250','416','403']
    assert sum(int(r['ordinary_listings']) for r in rows[:6])==688
    assert sum(int(r['ordinary_listings']) for r in rows)==6166
    page.click('#boardMore')
    expect(page.locator('#boardList button')).to_have_count(196)
    page.get_by_role('button',name='Follow 519,').click()
    expect(page.locator('#rankTitle')).to_have_text('519 · 1997 · Tied #7')
    fits()
    page.click('#boardNext')
    page.locator('#boardCursor').press('ArrowRight')
    page.select_option('#followCode','604')
    expect(page.locator('#rankTitle')).to_have_text('604 · 1999 · #2')
    expect(page.locator('#boardShare')).to_have_attribute('href','#board=1999&code=604')
    page.click('#compareArea')
    expect(page.locator('#aNumbers')).to_have_text('75 → 49')
    expect(page.locator('#bNumbers')).to_have_text('97 → 50')
    page.click('#boardJump')
    page.click('#goPeak')
    expect(page.locator('#rankResult')).to_have_text('585 listings')
    page.locator('#run i[title^="1997"]').click()
    expect(page.locator('#rankTitle')).to_have_text('604 · 1997 · #2')
    page.click('#goBest')
    expect(page.locator('#rankTitle')).to_have_text('604 · 1988 · #1')
    page.select_option('#followCode','250')
    expect(page.locator('#rankTitle')).to_have_text('250 · 1988 · Unranked')
    page.click('#boardPresets button[data-year="2006"]')
    expect(page.locator('#rankResult')).to_have_text('10 listings')
    page.locator('#boardCursor').press('End')
    expect(page.locator('#boardNext')).to_be_disabled()
    page.locator('#boardCursor').press('Home')
    expect(page.locator('#boardBack')).to_be_disabled()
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
