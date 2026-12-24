# Junta os quadros com a intro oficial, que uma mancha de tinta revela. Uso: python3 montar.py <quadros> <intro.mp4> <saida.mp4> <fps>
import sys, subprocess, os, numpy as np
from PIL import Image, ImageFilter
D, INTRO, OUT, fps = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
T0, FIM, INI = 16.62, 20.0, 4.62  # a mancha começa em T0; o trecho original toca de INI até o último quadro, sem mudar a velocidade
W, H = Image.open(f'{D}/00000.jpg').size; ew = round(W * 1200 / 1080 / 2) * 2; eh = round(ew * 9 / 16 / 2) * 2; ch = eh // 2 * 2
le = subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', str(INI), '-i', INTRO, '-vf', f'scale={ew}:-2,crop={W}:ih,pad={W}:{H}:0:(oh-ih)/2:0x3BDE57,fps={fps}', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE)
es = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(fps), '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', OUT], stdin=subprocess.PIPE)
g = np.random.default_rng(7); ru = sum(np.asarray(Image.fromarray(g.integers(0, 255, (n * 16 // 9, n), dtype=np.uint8)).resize((W, H), Image.BICUBIC), float) / 255 * a for n, a in ((5, .5), (14, .3), (45, .14), (160, .06)))
y, x = np.mgrid[0:H, 0:W]; campo = np.hypot(x / W - .48, (y / H - .65) * H / W) * (.72 + .62 * ru)  # nasce na peça que ele segura
ult = None
for i in range(round(FIM * fps)):
    t = i / fps; f = f'{D}/{i:05d}.jpg'; a = np.asarray(Image.open(f), float) if t < 17.15 and os.path.exists(f) else None
    if t >= T0 - 1e-6:
        q = le.stdout.read(W * H * 3); ult = np.frombuffer(q, np.uint8).reshape(H, W, 3).astype(float) if len(q) == W * H * 3 else ult
        if a is not None:
            k = min(1, (t - T0) / .5); R = 2.0 * k ** 1.7; m = np.clip((R - campo) / .035, 0, 1)[..., None]; b = np.exp(-((R - campo - .03) / .022) ** 2)[..., None] * min(1, k * 6)
            a = a * (1 - m) + ult * m * (1 - .16 * b)
        else: a = ult
    es.stdin.write(a.round().clip(0, 255).astype(np.uint8).tobytes())
es.stdin.close(); es.wait()
