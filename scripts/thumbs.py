"""Creates the gallery thumbnails that are missing, from the full-size photos.

    python scripts/thumbs.py        (needs Pillow)

For public/images/photo/<name>.webp it writes, when the file does not exist yet:
  <name>-thumb.webp   800 px wide, computers
  <name>-thumb-s.webp 520 px wide, phones (a column is about 184 px, up to 3 dots per px)
The full-size photo is only read, never changed.
"""
import re
import shutil
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PHOTOS = ROOT / 'public/images/photo'
SIZES = {'-thumb': (800, 82), '-thumb-s': (520, 92)}  # suffix: (width in px, WebP quality)

names = re.findall(r"file: '([^']+)'", (ROOT / 'src/content/photos.ts').read_text(encoding='utf-8'))
for name in names:
    for suffix, (width, quality) in SIZES.items():
        out = PHOTOS / f'{name}{suffix}.webp'
        if out.exists():
            continue
        with Image.open(PHOTOS / f'{name}.webp') as photo:
            photo = photo.convert('RGB')
            photo.thumbnail((width, 10_000), Image.LANCZOS)
            photo.save(out, 'WEBP', quality=quality, method=6, use_sharp_yuv=True)
        # a grainy photo can weigh more in the small size: phones then get the 800 px file
        wide = PHOTOS / f'{name}-thumb.webp'
        if suffix == '-thumb-s' and out.stat().st_size > wide.stat().st_size:
            shutil.copyfile(wide, out)
        print(f'{out.name}  {out.stat().st_size // 1024} KB')
