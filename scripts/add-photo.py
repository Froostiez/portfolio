"""Adds one photo to the gallery: files, thumbnails and entry.

    python scripts/add-photo.py path/to/photo.jpg        (needs Pillow)

It asks for the two descriptions (or pass --fr "..." and --en "..."), then:
  1. writes public/images/photo/<name>.webp, 2000 px at most, never enlarged, without the camera data
     (date, device, GPS position)
  2. creates the two thumbnails (scripts/thumbs.py)
  3. adds the entry at the end of src/content/photos.ts
The original file is only read. <name> is the next free pNN, or --name. Nothing is ever overwritten.
"""
import argparse
import io
import re
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageCms, ImageOps

ROOT = Path(__file__).resolve().parent.parent
PHOTOS = ROOT / 'public/images/photo'
CONTENT = ROOT / 'src/content/photos.ts'
LIST_END = '\n];'

args = argparse.ArgumentParser(description='Add one photo to the gallery.')
args.add_argument('photo', type=Path)
args.add_argument('--fr', help='description in French')
args.add_argument('--en', help='description in English')
args.add_argument('--place', help='place, shown in the viewer (optional)')
args.add_argument('--name', help='file name without extension (default: the next pNN)')
args.add_argument('--quality', type=int, default=90, help='WebP quality, 1 to 100 (default: 90)')
a = args.parse_args()

if not a.photo.is_file():
    sys.exit(f'File not found: {a.photo}')

with CONTENT.open(encoding='utf-8', newline='') as f:
    source = f.read()
eol = '\r\n' if '\r\n' in source else '\n'
text = source.replace('\r\n', '\n')
start = text.index('export const photos')
end = text.find(LIST_END, start)
if end < 0:
    sys.exit('The end of the photo list was not found in src/content/photos.ts')

name = a.name
if not name:
    used = [int(n) for n in re.findall(r"file: 'p(\d+)'", text)] + [int(m[1]) for p in PHOTOS.glob('p*.webp') if (m := re.match(r'p(\d+)', p.name))]
    name = f'p{max(used, default=0) + 1:02d}'
if not re.fullmatch(r'[a-z0-9-]+', name):
    sys.exit('The name may only hold a-z, 0-9 and -')
out = PHOTOS / f'{name}.webp'
if out.exists() or f"file: '{name}'" in text:
    sys.exit(f'{name} already exists, choose another --name')

fr = (a.fr or input('Description in French: ')).strip()
en = (a.en or input('Description in English: ')).strip()
if not fr or not en:
    sys.exit('Both descriptions are needed. Nothing was written.')

try:
    photo = Image.open(a.photo)
    photo.load()
except OSError:
    sys.exit(f'{a.photo.name} cannot be read. Export it as JPEG, PNG or WebP first (HEIC and RAW are not supported).')
profile = photo.info.get('icc_profile')
photo = ImageOps.exif_transpose(photo).convert('RGB')
if profile:  # phones often use a wider colour space: keep the same colours in the one browsers expect
    try:
        photo = ImageCms.profileToProfile(photo, ImageCms.ImageCmsProfile(io.BytesIO(profile)), ImageCms.createProfile('sRGB'))
    except ImageCms.PyCMSError:
        print('The colour profile could not be read, compare the colours with the original.')
photo.thumbnail((2000, 2000), Image.LANCZOS)
# a new image holds the pixels only, none of the camera data
clean = Image.new('RGB', photo.size)
clean.paste(photo)
clean.save(out, 'WEBP', quality=a.quality, method=6, use_sharp_yuv=True)


def quoted(value: str) -> str:
    return '"' + value.replace('\\', '\\\\').replace('"', '\\"') + '"'


place = f', place: {quoted(a.place)}' if a.place else ''
entry = f"\n  {{ file: '{name}', w: {clean.width}, h: {clean.height}{place}, alt: {{ fr: {quoted(fr)}, en: {quoted(en)} }} }},"
if not text[start:end].rstrip().split('//')[0].rstrip().endswith((',', '[')) and not re.search(r',\s*(//[^\n]*)?$', text[start:end]):
    out.unlink()
    sys.exit('The last line of the photo list has no comma, add it first. Nothing was written.')
with CONTENT.open('w', encoding='utf-8', newline='') as f:
    f.write((text[:end] + entry + text[end:]).replace('\n', eol))

subprocess.run([sys.executable, str(ROOT / 'scripts/thumbs.py')], check=True)
print(f'{name} added: {clean.width} x {clean.height}, {out.stat().st_size // 1024} KB. It is the last photo of the gallery.')
print('Move its line in src/content/photos.ts to change its place, then run: npm run build')
