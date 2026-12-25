# Folha com todas as poses. Uso: python3 contato.py <pasta dos PNGs> <saida.png>
import sys
from PIL import Image, ImageDraw, ImageFont
d, o = sys.argv[1:3]; H = 1000; T = 70
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 34)
A = [('angulo-frente','Frente'),('angulo-3-4','3/4'),('angulo-lado','Lado'),('angulo-costas','Costas')]
B = [('pose-curioso-olhando-para-baixo','Curioso, olhando para baixo'),('pose-abracando-algo-grande','Abraçando algo grande'),('pose-sentado-satisfeito','Sentado, satisfeito'),('pose-costas-olhando-para-cima','De costas, olhando para cima'),('pose-acenando','Acenando')]
def ab(n):
    i = Image.open(f'{d}/{n}.png'); assert i.mode == 'RGBA' and i.height == 3000; a = i.getchannel('A'); w, h = i.size
    assert max(a.crop(b).getextrema()[1] for b in [(0,0,w,1),(0,h-1,w,h),(0,0,1,h),(w-1,0,w,h)]) == 0, n + ' encosta na borda'
    return i.resize((round(w * H / h), H), Image.LANCZOS)
L = [[(ab(n), t) for n, t in r] for r in (A, B)]; W = max(sum(i.width for i, _ in r) for r in L) + 160
s = Image.new('RGB', (W, 2 * (H + T) + 60), '#F6EBD8'); g = ImageDraw.Draw(s)
for k, r in enumerate(L):
    v = (W - sum(i.width for i, _ in r)) / (len(r) + 1); x = v; y = 20 + k * (H + T + 10)
    for i, t in r:
        s.paste(i, (round(x), y), i); g.text((x + i.width / 2, y + H + 30), t, font=F, fill='#4A4038', anchor='mm'); x += i.width + v
s.save(o); print(s.size)
