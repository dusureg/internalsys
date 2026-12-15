"""Admin (4.10): a QR code with a text or a link of the person's own, on labels and on receipts. The designer of every kind has "The QR code holds": the code of the record (the default), a text,
or a link; the {words} of the record are filled in for each label. A text that is empty, a link that is not http:// or https://, or one longer than 213 bytes falls back to the code of the record
and the screen says how many labels did. The QR encoder was widened from 40 plain characters (versions 1 to 3) to 213 bytes of UTF-8 (versions 1 to 10, blocks interleaved, version information):
every size is decoded here with a real decoder (OpenCV), including Arabic. A phone camera and a real label printer were not available."""
import os, subprocess, tempfile
from lib import *
from s33_labels import decode_qr, decode_svg, settle
from s41_labels_hub import hub, pick, labs, set_val

try:
    import cv2, numpy as np
except Exception:                                                      # the decoder is a development tool only
    cv2 = None


def qr_of(pg, n=0, sel='#lkSheet .lbl'):                               # what the n-th label's QR holds (as drawn), and the note when it fell back to the code
    return pg.evaluate("""([sel, n]) => { const e = document.querySelectorAll(sel)[n]; const q = e.querySelector('.lbl-qr'); return { text: q ? q.dataset.code : null, note: e.getAttribute('data-qr-note') }; }""", [sel, n])


def set_text(pg, v):
    pg.fill('#lkQrText', v); settle(pg)


def mode(pg, m):
    pg.select_option('#lkQrMode', m); settle(pg)


def run(S):
    r, pg = S.r, S.admin
    pg.set_viewport_size({'width': 1280, 'height': 900})
    on_dialog = lambda d: d.accept()
    pg.on('dialog', on_dialog)                                                       # removed at the end: later suites bring their own dialog handlers
    pg.evaluate("location.hash = '#dashboard'"); pg.wait_for_selector('#btnNewClient', timeout=30000)

    # ================= the encoder: every size, decoded by a real decoder =================
    pg.evaluate("location.hash = '#labels/project'"); pg.wait_for_selector('#lkPicker', timeout=40000)
    cases = [('a' * n) for n in (1, 14, 15, 42, 43, 62, 84, 106, 122, 152, 180, 200, 213)] + ['https://abdo.example.com/portal/#client/DS-CL-1001', 'مطبخ دوسر - رقم المشروع DS-KIT-2611-0001',
             'ملاحظة: الدفعة الثانية مستحقة خلال أسبوع من تاريخ التسليم المبدئي للمطبخ، وللاستفسار اتصل بنا', 'Line one\nLine two']
    bad, versions = [], []
    for text in cases:
        info = pg.evaluate("""(text) => { const q = qrMatrix(text); const holder = document.createElement('div'); holder.id = 'qrProbe'; holder.append(lblQr(text)); document.body.append(holder);
          return { version: q.version, size: q.size, fits: qrFits(text) }; }""", text)
        got = decode_svg(pg, '#qrProbe .lbl-qr'); pg.evaluate("document.getElementById('qrProbe').remove()")
        versions.append(info['version'])
        if got != text: bad.append((len(text.encode()), info['version'], got[:30] if got else got))
    r.check(f'the QR encoder reads back exactly through a real decoder: {len(cases)} texts from 1 to 213 bytes, plain, Arabic, a link and a text with a line break', not bad, str(bad))
    r.check('they use versions 1 to 10 (every size class from 1 to 10 appears) and a text of 214 bytes does not fit', sorted(set(versions)) == list(range(1, 11)) and pg.evaluate("() => [qrFits('a'.repeat(213)), qrFits('a'.repeat(214)), QR_MAX_BYTES]") == [True, False, 213], str(sorted(set(versions))))
    r.check('the length of a plain Arabic letter counts as two bytes (UTF-8), so about 100 Arabic letters fit', pg.evaluate("() => [qrFits('م'.repeat(106)), qrFits('م'.repeat(107))]") == [True, False])

    # ================= the designer of the project labels =================
    hub(pg, 'project'); pick(pg, 'project'); pg.evaluate("document.getElementById('lkDesigner').open = true")
    first = labs(pg)[0]; sku = first['code']
    r.check('by default the QR code holds the code of the record, and the text box is not shown', pg.input_value('#lkQrMode') == 'code' and not pg.is_visible('#lkQrText') and qr_of(pg)['text'] == sku and qr_of(pg)['note'] is None, str(qr_of(pg)))
    r.check('the three choices are offered', pg.evaluate("() => [...document.querySelectorAll('#lkQrMode option')].map((o) => o.value)") == ['code', 'text', 'link'])

    mode(pg, 'text'); r.check('choosing a text shows its box', pg.is_visible('#lkQrText'))
    set_text(pg, 'Order {sku} / {brand}')
    brand = pg.evaluate("() => brandName()")
    got = qr_of(pg)
    r.check('the words of the record are filled in, label by label', got['text'] == f'Order {sku} / {brand}' and got['note'] is None, str(got))
    r.check('and a real decoder reads that text from the drawn QR code', decode_svg(pg, '#lkSheet .lbl .lbl-qr') == f'Order {sku} / {brand}')
    set_text(pg, 'مطبخ {sku}')
    r.check('Arabic text is read back too', decode_svg(pg, '#lkSheet .lbl .lbl-qr') == f'مطبخ {sku}')
    r.check('the barcode still holds the code of the record (only the QR code changed)', labs(pg)[0]['bar'] == sku and labs(pg)[0]['code'] == sku)

    mode(pg, 'link'); set_text(pg, 'https://example.com/p/{sku}')
    r.check('a link works the same way', decode_svg(pg, '#lkSheet .lbl .lbl-qr') == f'https://example.com/p/{sku}' and qr_of(pg)['note'] is None)
    long_link = 'https://example.com/' + 'a' * 180
    set_text(pg, long_link)
    r.check('a link of 200 bytes (version 10) is read back', decode_svg(pg, '#lkSheet .lbl .lbl-qr') == long_link)

    set_text(pg, 'example.com/p')
    g = qr_of(pg)
    r.check('a "link" without http:// or https:// falls back to the code of the record, and the label is marked', g['text'] == sku and g['note'] == 'badlink', str(g))
    r.check('the screen says how many QR codes use the code instead', 'hold the code of the record because' in pg.inner_text('#lkCount') or 'hold the code of the record because' in pg.inner_text('.lk-screen'), pg.inner_text('.lk-screen')[:300])
    set_text(pg, '')
    g = qr_of(pg); r.check('an empty text falls back to the code', g['text'] == sku and g['note'] == 'empty', str(g))
    set_text(pg, 'https://example.com/' + 'ب' * 120)                    # the box holds 200 letters, so a longer-than-213-byte link is made of two-byte letters (20 + 240 bytes)
    g = qr_of(pg); r.check('a link of more than 213 bytes falls back to the code (never a QR that does not read)', g['text'] == sku and g['note'] == 'long', str(g))
    r.check('the text box itself stops at 200 letters', pg.evaluate("() => document.getElementById('lkQrText').maxLength") == 200)
    mode(pg, 'text'); set_text(pg, 'مطبخ ' * 60)
    g = qr_of(pg); r.check('and so does an Arabic text that is longer than 213 bytes (two bytes a letter)', g['text'] == sku and g['note'] == 'long', str(g))
    set_text(pg, 'javascript:alert(1)'); mode(pg, 'link')
    g = qr_of(pg); r.check('a link that is not http(s) is never printed (no javascript: or other schemes)', g['text'] == sku and g['note'] == 'badlink', str(g))

    # saved with the design, kept per kind
    mode(pg, 'link'); set_text(pg, 'https://example.com/p/{sku}'); pg.click('#lkSave'); toast_text(pg, 'Saved')
    saved = pg.evaluate("() => session.settings.labelKinds.project && [session.settings.labelKinds.project.qrMode, session.settings.labelKinds.project.qrText]")
    r.check('the choice is saved with the design of that kind', saved == ['link', 'https://example.com/p/{sku}'], str(saved))
    hub(pg, 'part'); pick(pg, 'part'); pg.evaluate("document.getElementById('lkDesigner').open = true")
    r.check('another kind keeps its own design (parts still hold their own code)', pg.input_value('#lkQrMode') == 'code')
    hub(pg, 'project'); pick(pg, 'project'); pg.evaluate("document.getElementById('lkDesigner').open = true")
    r.check('coming back, the project labels still use the link', pg.input_value('#lkQrMode') == 'link' and pg.input_value('#lkQrText') == 'https://example.com/p/{sku}' and qr_of(pg)['text'] == f'https://example.com/p/{sku}')

    # ================= the printed page =================
    if cv2 is not None:
        tmp = tempfile.mkdtemp(prefix='qrc')
        from s41_labels_hub import printed, page_png
        pdf = os.path.join(tmp, 'p.pdf'); printed(pg, pdf)
        img = page_png(pdf, 1, 300, tmp)
        r.check('the printed page (300 dpi) decodes with a real decoder as the link', decode_qr(img) == f'https://example.com/p/{sku}', repr(decode_qr(img)))

    # ================= inventory and receipts =================
    hub(pg, 'inventory'); pick(pg, 'inventory'); pg.evaluate("document.getElementById('lkDesigner').open = true"); mode(pg, 'text'); set_text(pg, 'MAT {id} {name}')
    inv = labs(pg)
    if inv:
        g = qr_of(pg)
        r.check('inventory labels fill in their own words', g['text'] is not None and g['text'].startswith('MAT ') and g['note'] is None and '{' not in g['text'], str(g))
    hub(pg, 'receipt')
    pg.fill('#lkFrom', ''); pg.fill('#lkTo', ''); pg.dispatch_event('#lkFrom', 'change'); pg.dispatch_event('#lkTo', 'change')
    pg.click('#lkRcLoad'); pg.wait_for_selector('#lkPicker'); settle(pg); pick(pg, 'receipt'); pg.evaluate("document.getElementById('lkDesigner').open = true")
    if pg.locator('#lkSheet .lk-rc').count():
        mode(pg, 'text'); set_text(pg, 'Receipt {code} from {brand}')
        code = pg.evaluate("() => document.querySelector('#lkSheet .lk-rc').dataset.code"); brand = pg.evaluate("() => brandName()")
        got = qr_of(pg, 0, '#lkSheet .lk-rc')
        r.check('a receipt can carry a text of its own in its QR code', got['text'] == f'Receipt {code} from {brand}' and got['note'] is None, str(got))
        r.check('and a real decoder reads it', decode_svg(pg, '#lkSheet .lk-rc .lbl-qr') == f'Receipt {code} from {brand}')
        mode(pg, 'link'); set_text(pg, 'nothing')
        r.check('a receipt falls back to its number when the link is not valid', qr_of(pg, 0, '#lkSheet .lk-rc')['text'] == code)
    else:
        r.check('(no receipts to print in this run: the receipt part is skipped)', True)
    pg.remove_listener('dialog', on_dialog)
