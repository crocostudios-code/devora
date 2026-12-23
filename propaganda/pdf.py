# PDF de exemplo: capa do catálogo e o começo do texto. Uso: python3 pdf.py <saida>
import sys, json, pathlib
from reportlab.pdfgen import canvas
from reportlab.lib.utils import simpleSplit
CAT = pathlib.Path(__file__).resolve().parent.parent / 'catalogo'; i = 'dom-casmurro'
x = next(x for x in json.load(open(CAT / 'catalogo.json')) if x['id'] == i); W, H = 420, 630
c = canvas.Canvas(sys.argv[1] + '/dom-casmurro.pdf', pagesize=(W, H)); c.setTitle(x['titulo']); c.setAuthor(x['autor'])
c.drawImage(str(CAT / x['capa']), 0, 0, W, H); c.showPage(); y = H - 60; c.setFont('Times-Roman', 13)
for p in (CAT / x['arquivo']).read_text().split('\n\n')[1:60]:
    for l in simpleSplit(p.lstrip('# '), 'Times-Roman', 13, W - 100) + ['']:
        if y < 60: c.showPage(); c.setFont('Times-Roman', 13); y = H - 60
        c.drawString(50, y, l); y -= 19
c.save()
