# Monta os arquivos de exemplo (EPUB e CBZ) que entram na estante durante a gravação.
# Uso: python3 -I arquivos.py <pasta com cap/ e croc/> <saida>
import sys, re, json, zipfile, html, pathlib
base, saida = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]); saida.mkdir(parents=True, exist_ok=True)
CAT = pathlib.Path(__file__).resolve().parent.parent / 'catalogo'
cat = {x['id']: x for x in json.load(open(CAT / 'catalogo.json'))}
def epub(i):
    x = cat[i]; caps = []; t = (CAT / x['arquivo']).read_text()
    for l in re.split(r'\n\s*\n', t):
        l = l.strip()
        if not l or l.startswith('# '): continue
        if l.startswith('## '): caps.append([l[3:], []]); continue
        if not caps: caps.append([x['titulo'], []])
        caps[-1][1].append(l)
    with zipfile.ZipFile(saida / f'{i}.epub', 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('mimetype', 'application/epub+zip', zipfile.ZIP_STORED)
        z.writestr('META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="l.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
        z.write(CAT / x['capa'], 'capa.jpg')
        its = ''.join(f'<item id="c{k}" href="c{k}.xhtml" media-type="application/xhtml+xml"/>' for k in range(len(caps)))
        z.writestr('l.opf', f'<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="i"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="i">{i}</dc:identifier><dc:title>{html.escape(x["titulo"])}</dc:title><dc:creator>{x["autor"]}</dc:creator><dc:language>pt-BR</dc:language><meta name="cover" content="capa"/></metadata><manifest><item id="capa" href="capa.jpg" media-type="image/jpeg" properties="cover-image"/><item id="n" href="n.xhtml" media-type="application/xhtml+xml" properties="nav"/>{its}</manifest><spine>{"".join(f"<itemref idref=\"c{k}\"/>" for k in range(len(caps)))}</spine></package>')
        z.writestr('n.xhtml', '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="toc"><ol>' + ''.join(f'<li><a href="c{k}.xhtml">{html.escape(c[0])}</a></li>' for k, c in enumerate(caps)) + '</ol></nav></body></html>')
        for k, (h, ps) in enumerate(caps):
            z.writestr(f'c{k}.xhtml', f'<html xmlns="http://www.w3.org/1999/xhtml"><head><title>{html.escape(h)}</title></head><body><h2>{html.escape(h)}</h2>' + ''.join(f'<p>{html.escape(p)}</p>' for p in ps) + '</body></html>')
# Livros famosos: só a capa é de verdade. Por dentro vai um texto de exemplo, que nunca aparece no vídeo.
FAMOSOS = dict(hp1=('Harry Potter e a Pedra Filosofal', 'J.K. Rowling'), hp2=('Harry Potter e a Câmara Secreta', 'J.K. Rowling'), hp3=('Harry Potter e o Prisioneiro de Azkaban', 'J.K. Rowling'), hobbit=('O Hobbit', 'J.R.R. Tolkien'), principe=('O Pequeno Príncipe', 'Antoine de Saint-Exupéry'), narnia=('As Crônicas de Nárnia', 'C.S. Lewis'), aneis=('A Sociedade do Anel', 'J.R.R. Tolkien'), jogos=('Jogos Vorazes', 'Suzanne Collins'), monica=('Turma da Mônica', 'Mauricio de Sousa'))
def famoso(i):
    t, a = FAMOSOS[i]; (saida / f'{i}.md').write_text('# x\n\n' + '\n\n'.join(f'## Capítulo {k}\n\n' + '\n\n'.join(['Texto de exemplo para mostrar o app em funcionamento. ' * 12] * 6) for k in range(1, 13)))
    cat[i] = dict(titulo=t, autor=a, arquivo=saida / f'{i}.md', capa=base / 'cap' / f'{i}.jpg'); epub(i); (saida / f'{i}.md').unlink()
def cbz(i, titulo, autor, paginas):
    with zipfile.ZipFile(saida / f'{i}.cbz', 'w', zipfile.ZIP_STORED) as z:
        for k, f in enumerate(paginas): z.write(f, f'{k:02}.jpg')
        z.writestr('ComicInfo.xml', f'<?xml version="1.0"?><ComicInfo><Title></Title><Series>{titulo}</Series><Writer>{autor}</Writer><LanguageISO>pt</LanguageISO></ComicInfo>')
for i in 'missa-do-galo o-alienista da-terra-a-lua dom-casmurro'.split(): epub(i)
for i in FAMOSOS: famoso(i)
cbz('onepiece', 'One Piece', 'Eiichiro Oda', [base / 'cap/onepiece.jpg'] * 40); cbz('naruto', 'Naruto', 'Masashi Kishimoto', [base / 'cap/naruto.jpg'] * 3); cbz('batman', 'Batman', 'Alan Moore', [base / 'cap/batman.jpg'] * 3)
cbz('croc', 'Croc: Especial de Natal', 'Crocô Studios', sorted((base / 'croc').glob('*.jpg')))
