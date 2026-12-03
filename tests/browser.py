"""Run against a local production build. See README for dependencies and browser selection."""
import argparse
import json
import os
import time
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright, expect

parser = argparse.ArgumentParser()
parser.add_argument('--url', default='http://127.0.0.1:3045')
parser.add_argument('--browser', choices=['chromium', 'firefox', 'webkit'], default='chromium')
parser.add_argument('--executable')
parser.add_argument('--evidence', type=Path)
parser.add_argument('--original', action='store_true', help='Exercise the original-background path, without model inference.')
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
portrait = root / 'docs/examples/source.jpg'

with TemporaryDirectory() as tmp, sync_playwright() as p:
    work = Path(tmp)
    original = Image.open(portrait)
    frames = [ImageChops.offset(original, i * 7, 0) for i in range(5)]
    gif = work / 'moving.gif'
    frames[0].save(gif, save_all=True, append_images=frames[1:], duration=120, loop=0)
    options = {'headless': True}
    if args.executable:
        options['executable_path'] = args.executable
    if args.browser == 'chromium' and args.executable:
        options['args'] = ['--no-sandbox', '--no-zygote', '--single-process', '--use-gl=angle', '--use-angle=swiftshader-webgl', '--disable-dev-shm-usage']
    browser = getattr(p, args.browser).launch(**options)
    page = browser.new_page(viewport={'width':390, 'height':844}, accept_downloads=True)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.goto(args.url, wait_until='domcontentloaded')
    for width, height in [(390,844),(412,915),(768,1024),(1440,900)]:
        page.set_viewport_size({'width':width,'height':height})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.set_viewport_size({'width':390,'height':844})
    page.get_by_text('Upload file',exact=True).click()
    results = []
    for file, mode, name in [(portrait,'person','portrait'),(gif,'all','animation')]:
        page.locator('input[type=file]').first.set_input_files(file)
        page.get_by_label(file.name+' sticker preview').wait_for()
        if not args.original:
            page.get_by_text('Remove background (AI)').check()
            page.locator('select').filter(has=page.locator('option[value=person]')).select_option(mode)
        start = time.monotonic()
        page.get_by_role('button',name='Create sticker',exact=True).click()
        button = page.get_by_text('Download sticker',exact=True)
        button.wait_for(timeout=120000)
        elapsed = time.monotonic()-start
        with page.expect_download() as pending:
            button.click()
        out = work/(name+'.webp')
        pending.value.save_as(out)
        with Image.open(out) as image:
            assert image.size == (512,512) and image.n_frames >= (2 if mode=='all' else 1)
            assert out.stat().st_size <= (500000 if mode=='all' else 100000)
            duration = 0
            for i in range(image.n_frames):
                image.seek(i)
                hist = image.convert('RGBA').getchannel('A').histogram()
                assert hist[0]>10000 and hist[255]>10000
                duration += image.info.get('duration',0)
            assert 0 < duration <= 10000 if mode=='all' else duration == 0
            results.append(dict(sample=name, bytes=out.stat().st_size, frames=image.n_frames, duration_ms=duration, export_seconds=round(elapsed,3)))
        if args.evidence:
            args.evidence.mkdir(parents=True,exist_ok=True)
            (args.evidence/out.name).write_bytes(out.read_bytes())
            page.screenshot(path=str(args.evidence/(name+'-mobile.png')))
        page.get_by_text('Save to my library',exact=True).click()
        page.get_by_text('Saved on this device.',exact=True).wait_for()
        page.get_by_text('Save to my library',exact=True).click()
        page.get_by_text('Already in your library.',exact=True).wait_for()
        page.get_by_role('button',name='Close dialog').click()
    page.get_by_text('My library',exact=True).click()
    expect(page.locator('.library-row')).to_have_count(2)
    with page.expect_download() as zipped:
        page.get_by_text('Download collection ZIP').click()
    import zipfile
    with zipfile.ZipFile(zipped.value.path()) as z:
        assert len(json.loads(z.read('stickers.json')))==2
    assert not errors,errors
    print(json.dumps({'browser':browser.version,'remove_background':not args.original,'results':results},indent=2))
    browser.close()
