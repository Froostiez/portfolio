"""Images d'aperçu des liens (Open Graph, 1200x630) de chaque page.

Usage (depuis la racine du repo) : python scripts/og.py
Dépendances : Pillow, cairosvg (pour les logos SVG), police Inter installée
(sinon DejaVu). Sortie : public/og/*.jpg. Relancer après un ajout de projet
ou d'expérience du lab.
"""
import io
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / 'public'
OUT = PUB / 'og'
W, H = 1200, 630
BG = (15, 14, 20)
TEXT = (243, 239, 248)
MUTED = (169, 163, 184)
PINK = (255, 168, 207)


def font(weight, size):
    for p in [f'/usr/share/fonts/opentype/inter/Inter-{weight}.otf',
              f'C:/Windows/Fonts/Inter-{weight}.otf',
              '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf']:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default(size)


def load(path, size=None):
    p = PUB / path.lstrip('/')
    if p.suffix == '.svg':
        import cairosvg
        png = cairosvg.svg2png(url=str(p), output_width=size or 512)
        return Image.open(io.BytesIO(png)).convert('RGBA')
    return Image.open(p).convert('RGBA')


def cover(img, w, h):
    r = max(w / img.width, h / img.height)
    img = img.resize((round(img.width * r), round(img.height * r)), Image.LANCZOS)
    x, y = (img.width - w) // 2, (img.height - h) // 2
    return img.crop((x, y, x + w, y + h))


def rounded(img, radius):
    mask = Image.new('L', img.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, *img.size), radius, fill=255)
    out = Image.new('RGBA', img.size, (0, 0, 0, 0))
    out.paste(img, (0, 0), mask)
    return out


def base():
    """Fond sombre, grille de croix discrète (comme og.png), halo à droite."""
    im = Image.new('RGBA', (W, H), BG + (255,))
    d = ImageDraw.Draw(im)
    for y in range(18, H, 28):
        for x in range(18, W, 28):
            c = (70, 64, 92, 255) if (x // 28 + y // 28) % 2 else (88, 66, 92, 255)
            d.line((x - 3, y - 3, x + 3, y + 3), fill=c, width=1)
            d.line((x - 3, y + 3, x + 3, y - 3), fill=c, width=1)
    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse((620, 40, 1240, 620), fill=(120, 90, 170, 70))
    im.alpha_composite(glow.filter(ImageFilter.GaussianBlur(120)))
    return im


def brand(im):
    """Signature en haut à gauche : Ferdinand. (point rose)"""
    d = ImageDraw.Draw(im)
    f = font('Bold', 30)
    d.text((64, 52), 'Ferdinand', font=f, fill=TEXT)
    w = d.textlength('Ferdinand', font=f)
    d.text((64 + w, 52), '.', font=f, fill=PINK)


def text_block(im, title, subtitle, width=520, top=None):
    d = ImageDraw.Draw(im)
    ft = font('ExtraBold', 96 if len(title) < 10 else 72 if len(title) < 16 else 58)
    fs = font('Medium', 30)
    # sous-titre sur plusieurs lignes
    words, lines, cur = subtitle.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=fs) > width and cur:
            lines.append(cur)
            cur = w
        else:
            cur = t
    lines.append(cur)
    # titre : réduit, puis sur deux lignes si besoin, sans jamais dépasser `width`
    while d.textlength(title, font=ft) > width and ft.size > 56:
        ft = font('ExtraBold', ft.size - 4)
    tl = [title]
    if d.textlength(title, font=ft) > width:
        ws = title.split()
        for k in range(len(ws) - 1, 0, -1):
            a, b = ' '.join(ws[:k]), ' '.join(ws[k:])
            if d.textlength(a, font=ft) <= width:
                tl = [a, b]
                break
    lh = ft.getbbox('Hg')[3]
    total = lh * len(tl) + 28 + len(lines) * 42
    y = top if top is not None else (H - total) // 2 + 20
    for t in tl:
        d.text((64, y), t, font=ft, fill=TEXT)
        y += lh
    y += 28
    for ln in lines:
        d.text((64, y), ln, font=fs, fill=MUTED)
        y += 42


def save(im, name):
    OUT.mkdir(parents=True, exist_ok=True)
    im.convert('RGB').save(OUT / f'{name}.jpg', quality=86, optimize=True, progressive=True)
    print('og/' + name + '.jpg')


def ts_values(file, key):
    return re.findall(rf"{key}: '([^']*)'", (ROOT / 'src/content' / file).read_text(encoding='utf-8'))


def projects():
    im = base()
    brand(im)
    text_block(im, 'Projects', 'Web, mobile, IA et un stage : ce que j’ai construit.', width=480)
    src = (ROOT / 'src/content/projects.ts').read_text(encoding='utf-8')
    logos = ['/images/projects/' + l for l in re.findall(r"logo: P \+ '([^']*)'", src) if 'hero' not in l][:6]
    s, gap = 150, 34
    x0, y0 = 1200 - 64 - 3 * s - 2 * gap, (H - 2 * s - gap) // 2 + 20
    for i, l in enumerate(logos):
        tile = Image.new('RGBA', (s, s), (24, 23, 34, 255))
        lg = load(l, 300)
        lg.thumbnail((s - 36, s - 36), Image.LANCZOS)
        tile.alpha_composite(lg, ((s - lg.width) // 2, (s - lg.height) // 2))
        tile = rounded(tile, 28)
        im.alpha_composite(tile, (x0 + (i % 3) * (s + gap), y0 + (i // 3) * (s + gap)))
    save(im, 'projects')


def lab():
    im = base()
    brand(im)
    n = len(ts_values('experiments.ts', 'slug'))
    text_block(im, 'Lab', f'{n} expériences interactives : WebGL, simulations, génératif.', width=430)
    thumbs = ['concept', 'mcts-fire', 'raquette', 'foret']
    tw, th, gap = 300, 188, 22
    x0, y0 = 1200 - 56 - 2 * tw - gap, (H - 2 * th - gap) // 2 + 20
    for i, t in enumerate(thumbs):
        img = rounded(cover(load(f'/images/lab/thumbs/{t}.webp'), tw, th), 18)
        im.alpha_composite(img, (x0 + (i % 2) * (tw + gap), y0 + (i // 2) * (th + gap)))
    save(im, 'lab')


def photo():
    im = base()
    files = ['p02', 'p01', 'p05']
    cw = 1200 // 3
    for i, f in enumerate(files):
        im.alpha_composite(cover(load(f'/images/photo/{f}.webp'), cw, H), (i * cw, 0))
    shade = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shade)
    for y in range(H):
        a = int(230 * max(0, (y - 230) / (H - 230)) ** 1.2)
        sd.line((0, y, W, y), fill=BG + (a,))
    im.alpha_composite(shade)
    d = ImageDraw.Draw(im)
    d.text((64, 430), 'Photo', font=font('ExtraBold', 96), fill=TEXT)
    d.text((66, 548), 'Ville, montagne et nuit · @panoramiqe', font=font('Medium', 30), fill=MUTED)
    save(im, 'photo')


def about():
    im = base()
    brand(im)
    text_block(im, 'About', 'Élève ingénieur à Télécom SudParis (IP Paris), en échange à l’UC3M. Code, data et curiosité.', width=560)
    cv = Image.new('RGBA', (300, 300), (0, 0, 0, 0))
    lg = load('/favicon.svg', 300)
    cv.alpha_composite(lg)
    im.alpha_composite(rounded(cv, 60), (1200 - 64 - 330, (H - 300) // 2 + 20))
    save(im, 'about')


def experiments():
    src = (ROOT / 'src/content/experiments.ts').read_text(encoding='utf-8')
    for block in re.split(r'\n  \{', src)[1:]:
        slug = re.search(r"slug: '([^']*)'", block)
        thumb = re.search(r"thumb: '([^']*)'", block)
        title = re.search(r"title: '([^']*)'", block)
        desc = re.search(r"description: '([^']*)'", block)
        if not (slug and thumb and title):
            continue
        im = base()
        brand(im)
        d = ImageDraw.Draw(im)
        d.text((64, 136), 'LAB', font=font('SemiBold', 26), fill=PINK)
        sub = desc.group(1).replace('’', "'") if desc else ''
        sub = sub.split('. ')[0].rstrip('.')
        if len(sub) > 110:
            sub = sub[:107].rsplit(' ', 1)[0] + '…'
        text_block(im, title.group(1), sub.replace("'", '’'), width=450, top=190)
        th = rounded(load(thumb.group(1)), 22)  # 640x400 natif, pas d'agrandissement
        th.thumbnail((560, 350), Image.LANCZOS)
        im.alpha_composite(th, (1200 - 56 - th.width, (H - th.height) // 2 + 20))
        save(im, 'lab-' + slug.group(1))


if __name__ == '__main__':
    only = sys.argv[1:]
    for fn in [projects, lab, photo, about, experiments]:
        if not only or fn.__name__ in only:
            fn()
