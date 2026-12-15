"""v4.10 A saved picture carries the fonts of the paper. A box set in a web font that only the (mock) Google Fonts knows is saved as a PNG; the picture must look like the screen
(compared pixel by pixel with a screenshot of the live box), only the weights and letter ranges the text needs are written into it, the files are read once and kept, and when a font
cannot be read the picture is still made, in the device's font, and the screen says which font. A real report picture goes through the same path.
Needs the data of s01-s05 (an unlocked admin page)."""
import io
from lib import *

FX_JS = """async (cfg) => {
  document.getElementById('fxHost')?.remove(); document.getElementById('fxLink')?.remove();
  const link = document.createElement('link'); link.id = 'fxLink'; link.rel = 'stylesheet'; link.href = 'https://fonts.googleapis.com/css2?family=' + cfg.fam + ':wght@400;700&display=swap';
  document.head.append(link); await new Promise((ok) => { link.onload = ok; link.onerror = ok; });
  const host = document.createElement('div'); host.id = 'fxHost'; host.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#fff;padding:12px';
  const box = document.createElement('div'); box.id = 'fxBox'; box.style.cssText = 'width:460px;background:#fff;color:#000;padding:10px;box-sizing:border-box;font:700 34px/1.4 "' + cfg.fam + '",sans-serif';
  box.innerHTML = cfg.html; host.append(box); document.body.append(host);
  try { await document.fonts.load('700 34px "' + cfg.fam + '"', 'Hamburg'); } catch (e) {}
  return true;
}"""
SHOT_JS = """async (opts) => { const b = await domToPng(document.getElementById('fxBox'), opts); const fr = new FileReader(); return await new Promise((ok) => { fr.onload = () => ok(fr.result); fr.readAsDataURL(b); }); }"""


def to_img(data_url):
    import base64
    from PIL import Image
    return Image.open(io.BytesIO(base64.b64decode(data_url.split(',', 1)[1]))).convert('L')


def diff(a, b):
    import numpy as np
    h = min(a.height, b.height, 200); w = min(a.width, b.width)
    return float(np.abs(np.asarray(a.crop((0, 0, w, h)), dtype=float) - np.asarray(b.crop((0, 0, w, h)), dtype=float)).mean())


def run(S):
    r, pg, mock = S.r, S.admin, S.mock
    pg.set_viewport_size({'width': 1280, 'height': 900})
    pg.evaluate("location.hash = '#dashboard'"); pg.wait_for_selector('#adminNav', timeout=30000)
    pg.evaluate("() => { window.__t54 = []; const o = window.toast; window.toast = (m, k) => { window.__t54.push(String(m)); return o(m, k); }; }")
    errs0 = len(S.errors)

    # ---------- a box in a web font ----------
    pg.evaluate(FX_JS, {'fam': 'DsTestFace', 'html': 'Hamburgefonts 0123'})
    live = to_img('data:image/png;base64,' + __import__('base64').b64encode(pg.locator('#fxBox').screenshot()).decode())
    info = pg.evaluate("async () => { await lazyLoad('imgfonts'); const f = await imgFontsFor(document.getElementById('fxBox')); return { css: f.css, embedded: f.embedded, missing: f.missing }; }")
    n_face = info['css'].count('@font-face')
    r.check('the fonts of a box are found: the family is written into the picture, nothing is missing', info['embedded'] == ['DsTestFace'] and info['missing'] == [], str({k: info[k] for k in ('embedded', 'missing')}))
    r.check('only what the text needs: one weight (700) and one letter range (Latin) of the family, as a data address', n_face == 1 and 'font-weight:700' in info['css'] and 'unicode-range:U+0000-00FF' in info['css'] and 'url("data:' in info['css'], f'{n_face} faces')
    r.check('the file itself is inside the picture (no web address is left in it)', 'https://' not in info['css'])
    pg.evaluate("document.getElementById('fxBox').innerHTML = 'Hamburgefonts <b style=\"font-weight:400\">light</b> مرحبا'")
    info2 = pg.evaluate("async () => { const f = await imgFontsFor(document.getElementById('fxBox')); return f.css; }")
    r.check('an Arabic word and a second weight bring their own parts of the font (700 and 400, Latin and Arabic: four faces)', info2.count('@font-face') == 4 and 'U+0600-06FF' in info2 and 'font-weight:400' in info2, str(info2.count('@font-face')))
    pg.evaluate("document.getElementById('fxBox').textContent = 'Hamburgefonts 0123'")

    n_before = len([x for x in mock.reqlog if 'fonts.g' in x[2]])
    with_fonts = to_img(pg.evaluate(SHOT_JS, {'scale': 1, 'width': 460, 'exact': True}))
    n_after = len([x for x in mock.reqlog if 'fonts.g' in x[2]])
    pg.evaluate("() => { window.__imgFonts = window.imgFonts; window.imgFonts = async () => ({ css: '', embedded: [], missing: [] }); }")
    without = to_img(pg.evaluate(SHOT_JS, {'scale': 1, 'width': 460, 'exact': True}))
    pg.evaluate("() => { window.imgFonts = window.__imgFonts; }")
    d_with, d_without = diff(with_fonts, live), diff(without, live)
    print(f'   difference to the screen: with the fonts {d_with:.2f}, without {d_without:.2f}')
    r.check('the picture with the font looks like the screen (small difference to a screenshot of the live box)', d_with < 6, f'{d_with:.2f}')
    r.check('without the font the same picture is clearly different (so the comparison can see the font)', d_without > max(12, d_with * 3), f'{d_without:.2f} vs {d_with:.2f}')
    first = pg.evaluate("() => imgFileCache.size")
    pg.evaluate(SHOT_JS, {'scale': 1, 'width': 460, 'exact': True})
    r.check('the font files are read once and kept: a second picture asks for nothing', len([x for x in mock.reqlog if 'fonts.g' in x[2]]) == n_after and pg.evaluate("() => imgFileCache.size") == first, f'{n_before}->{n_after}')
    r.check('reading the font files raises no browser security complaint (the page may read exactly those two font addresses)', not [e for e in S.errors[errs0:] if 'Content Security' in e[2] or 'Refused' in e[2]], str(S.errors[errs0:][:2]))

    # ---------- the font cannot be read ----------
    mock.fonts = 'fail'; errs_fail = len(S.errors)
    pg.evaluate(FX_JS, {'fam': 'DsTestFace2', 'html': 'Hamburgefonts 0123'})
    data = pg.evaluate(SHOT_JS, {'scale': 1, 'width': 460, 'exact': True})
    r.check('when the font cannot be read the picture is still made (a PNG, in the device font)', data.startswith('data:image/png;base64,') and to_img(data).width == 460)
    said = [m for m in pg.evaluate("() => window.__t54") if 'DsTestFace2' in m]
    r.check('and the screen says which font was missing', len(said) == 1, str(said))
    pg.evaluate(SHOT_JS, {'scale': 1, 'width': 460, 'exact': True})
    r.check('a second picture with the same missing font does not repeat the message (a hundred labels would be a hundred messages)', len([m for m in pg.evaluate("() => window.__t54") if 'DsTestFace2' in m]) == 1)
    mock.fonts = 'ok'
    S.errors[errs_fail:] = [e for e in S.errors[errs_fail:] if 'Failed to load resource' not in e[2]]                # the refused font addresses of this test are expected
    pg.evaluate("() => { document.getElementById('fxHost')?.remove(); document.getElementById('fxLink')?.remove(); }")

    # ---------- a real report ----------
    open_report(pg, 'reorder')
    pg.evaluate("() => { window.__t54 = []; }")
    with pg.expect_download(timeout=60000) as dl:
        pg.click('#btnRpPng')
    png = f'{SP}/report-fonts.png'; dl.value.save_as(png)
    im = to_img('data:image/png;base64,' + __import__('base64').b64encode(open(png, 'rb').read()).decode())
    r.check('a real report is saved as a picture the same way (a real PNG, with ink) and says nothing about missing fonts', im.width == 1588 and im.height > 600 and im.getextrema()[0] < 120 and not [m for m in pg.evaluate("() => window.__t54") if 'font' in m.lower()], f'{im.size}')
    r.check('the picture of a report carries the page fonts (the files are in the keep)', pg.evaluate("() => imgFileCache.size") >= 1)
