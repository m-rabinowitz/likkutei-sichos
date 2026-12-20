# ממיר קובץ Word של "שיחה עם הערות" לטקסט אינטראקטיבי לאפליקציה.
# הערות שוליים (מספרים), הערות סיום (אותיות), הפניות ידניות (*1, 16) והפניות בטקסט ("הערה 14", "אות ב") הופכות לקישורים.
import sys, re, json, html
from zipfile import ZipFile
from lxml import etree

W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
esc = lambda s: html.escape(s, quote=True)

def heb(n):
    ones = 'אבגדהוזחט'; tens = 'יכלמנסעפצ'
    out = ''
    if n >= 100: out += 'קרשת'[n // 100 - 1]; n %= 100
    if n in (15, 16): return out + ('טו' if n == 15 else 'טז')
    if n >= 10: out += tens[n // 10 - 1]; n %= 10
    if n: out += ones[n - 1]
    return out

class Doc:
    def __init__(self, path):
        z = ZipFile(path)
        self.body = etree.fromstring(z.read('word/document.xml')).find(W + 'body')
        self.fn = {n.get(W + 'id'): n for n in etree.fromstring(z.read('word/footnotes.xml')).findall(W + 'footnote') if int(n.get(W + 'id')) > 0}
        self.en = {n.get(W + 'id'): n for n in etree.fromstring(z.read('word/endnotes.xml')).findall(W + 'endnote') if int(n.get(W + 'id')) > 0}
        self.fnum = {}; self.enum = {}  # word id -> label
        self.sub = set()                # labels of "*N" sub-notes that exist
        self.fn_order = []; self.en_order = []
        for r in self.body.iter(W + 'footnoteReference', W + 'endnoteReference'):
            i = r.get(W + 'id')
            if r.tag == W + 'footnoteReference' and i not in self.fnum:
                self.fnum[i] = str(len(self.fnum) + 1); self.fn_order.append(i)
            if r.tag == W + 'endnoteReference' and i not in self.enum:
                self.enum[i] = heb(len(self.enum) + 1); self.en_order.append(i)
        self.fn_labels = set(self.fnum.values()); self.en_labels = set(self.enum.values())

    # ---- inline ----
    def run_html(self, r, ctx):
        fr = r.find(W + 'footnoteReference'); er = r.find(W + 'endnoteReference')
        if fr is not None:
            lab = self.fnum.get(fr.get(W + 'id'), '?')
            return f'<a class="fn" data-note="f-{lab}">{lab}</a>'
        if er is not None:
            lab = self.enum.get(er.get(W + 'id'), '?')
            return f'<a class="en" data-note="e-{lab}">{lab}</a>'
        if r.find(W + 'footnoteRef') is not None or r.find(W + 'endnoteRef') is not None:
            return ''  # the note's own number: drawn by the list
        t = ''.join((x.text or '') if x.tag == W + 't' else ('\n' if x.tag in (W + 'br', W + 'cr') else ('\t' if x.tag == W + 'tab' else '')) for x in r)
        if not t: return ''
        rp = r.find(W + 'rPr')
        sup = rp is not None and rp.find(W + 'vertAlign') is not None and rp.find(W + 'vertAlign').get(W + 'val') == 'superscript'
        if sup:
            m = re.fullmatch(r'\s*(\*?)(\d+)\s*', t)
            if m and m.group(2) in self.fn_labels:
                lab = ('s' if m.group(1) else '') + m.group(2)
                return f'<a class="fn" data-note="f-{lab}">{esc(t.strip())}</a>'
            return f'<sup>{esc(t)}</sup>'
        h = esc(t).replace('\n', '<br>')
        if rp is not None:
            if rp.find(W + 'b') is not None and rp.find(W + 'b').get(W + 'val') not in ('0', 'false'): h = f'<b>{h}</b>'
            if rp.find(W + 'i') is not None and rp.find(W + 'i').get(W + 'val') not in ('0', 'false'): h = f'<i>{h}</i>'
        return h

    def para_inner(self, p, ctx=None):
        parts = []
        for el in p.iter(W + 'r'):
            # skip runs nested in deleted text etc.
            if el.getparent().tag in (W + 'del',): continue
            parts.append(self.run_html(el, ctx))
        return ''.join(parts)

    @staticmethod
    def align(p):
        jc = p.find(W + 'pPr/' + W + 'jc')
        return jc.get(W + 'val') if jc is not None else ''

    # ---- links inside text: "הערה 14", "אות ב" ----
    def crosslink(self, h):
        def fn(m):
            n = m.group(2)
            return f'{m.group(1)}<a class="fn x" data-note="f-{n}">{n}</a>' if n in self.fn_labels else m.group(0)
        h = re.sub(r'((?:ב|ו|ל|ש|וב|ול)?הער(?:ה|ות)\s+)(\d+)(?!\d)', fn, h)
        h = re.sub(r'(<a class="fn x" data-note="f-\d+">\d+</a>\s*ו\s*)(\d+)(?!\d)', fn, h)
        def en(m):
            lab = m.group(2)
            return f'{m.group(1)}<a class="en x" data-note="e-{lab}">{lab}</a>' if lab in self.en_labels else m.group(0)
        h = re.sub(r'((?:לעיל|לקמן)\s+(?:ו?ב?)אות\s+)([א-ת]{1,2})(?![א-ת])', en, h)
        h = re.sub(r'(<a class="en x" data-note="e-[^"]+">[^<]+</a>\s*ו(?:ב)?אות\s+)([א-ת]{1,2})(?![א-ת])', en, h)
        return h

    def note_html(self, n, kind):
        """A note's paragraphs. In footnotes, a paragraph opening with *N or * is a sub-note."""
        main, subs = [], []
        for p in n.findall(W + 'p'):
            inner = self.para_inner(p).strip()
            if not inner: continue
            plain = re.sub(r'<[^>]+>', '', inner).strip()
            m = re.match(r'^\*\s*(\d*)', plain)
            if kind == 'f' and m and subs is not None and plain.startswith('*'):
                lab = m.group(1)
                body = re.sub(r'^\s*(?:<[^>]+>)*\s*\*\s*(?:<[^>]+>)*\s*' + (re.escape(lab) if lab else ''), '', inner, count=1)
                body = re.sub(r'^(\s*</?(?:sup|b|i)>\s*)+', '', body)
                subs.append((lab, self.crosslink(body.strip())))
            else:
                main.append(self.crosslink(inner))
        return main, subs

    def build(self):
        paras = [p for p in self.body if p.tag == W + 'p']
        # cover: centered lines before the first justified paragraph with text
        # the title page: centered lines at the top; the body starts at the first non-centered line after them
        has = lambda p: bool(re.sub(r'<[^>]+>', '', self.para_inner(p)).strip())
        first_center = next((i for i, p in enumerate(paras) if self.align(p) == 'center' and has(p)), 0)
        first_body = next(i for i, p in enumerate(paras) if i > first_center and has(p) and self.align(p) != 'center')
        cover = [html.unescape(re.sub(r'<[^>]+>', '', self.para_inner(p).replace('<br>', '\n'))).strip() for p in paras[:first_body]]
        cover = [c for c in cover if c and c != 'ב"ה']
        # where the sicha starts: first paragraph holding a footnote reference
        sicha_start = next(i for i, p in enumerate(paras) if p.find('.//' + W + 'footnoteReference') is not None)
        intro, sicha = [], []
        for i, p in enumerate(paras[first_body:], start=first_body):
            inner = self.para_inner(p).strip()
            if not inner: continue
            plain = re.sub(r'<[^>]+>', '', inner).strip()
            if plain == 'הערות' and i > sicha_start: continue  # the endnotes' heading page
            al = self.align(p)
            cls = ' class="c"' if al == 'center' else (' class="end"' if al in ('right', 'end') and i > sicha_start and len(plain) < 60 else '')
            m = re.match(r'^([א-ת]{1,2})\.\s', plain)
            if m and i >= sicha_start:
                inner = re.sub(r'^((?:<[^>]+>)*)([א-ת]{1,2}\.)', r'\1<span class="ois">\2</span>', inner, count=1)
            html_p = f'<p{cls}>{self.crosslink(inner)}</p>'
            (sicha if i >= sicha_start else intro).append(html_p)
        footnotes = []
        for wid in self.fn_order:
            main, subs = self.note_html(self.fn[wid], 'f')
            lab = self.fnum[wid]
            # inline "*" inside a footnote points at its unnumbered sub-note
            star = [s for s in subs if not s[0]]
            if star:
                main = [re.sub(r'(?<=[\u05d0-\u05ea"\'\u05f4)\];])\*', f'<a class="fn" data-note="f-{lab}-s">*</a>', h, count=1) for h in main]
            footnotes.append({'id': f'f-{lab}', 'label': lab, 'html': ''.join(f'<p>{h}</p>' for h in main)})
            for sl, sh in subs:
                footnotes.append({'id': f'f-s{sl}' if sl else f'f-{lab}-s', 'label': f'*{sl}', 'html': f'<p>{sh}</p>', 'sub': True})
        endnotes = []
        for wid in self.en_order:
            main, subs = self.note_html(self.en[wid], 'e')
            lab = self.enum[wid]
            endnotes.append({'id': f'e-{lab}', 'label': lab, 'html': ''.join(f'<p>{h}</p>' for h in main)})
        return {'cover': cover, 'intro': ''.join(intro), 'sicha': ''.join(sicha), 'footnotes': footnotes, 'endnotes': endnotes}

if __name__ == '__main__':
    out = Doc(sys.argv[1]).build()
    json.dump(out, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    ids = {n['id'] for n in out['footnotes'] + out['endnotes']}
    refs = re.findall(r'data-note="([^"]+)"', out['intro'] + out['sicha'] + ''.join(n['html'] for n in out['footnotes'] + out['endnotes']))
    missing = sorted(set(r for r in refs if r not in ids))
    print('cover', out['cover'])
    print('footnotes', len(out['footnotes']), 'endnotes', len(out['endnotes']), 'refs', len(refs), 'broken', missing)
