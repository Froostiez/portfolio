"""Convertit une police OTF/TTF en police « typeface » JSON pour three.js (FontLoader / TextGeometry),
réduite aux caractères utiles. Utilisé pour les titres 3D du survol DTC :
    python scripts/typeface.py Inter-ExtraBold.otf src/scripts/dtc-title-font.json
(pip install fonttools). Police Inter, licence SIL OFL 1.1."""
import json, sys
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen

CHARS = ''.join(chr(c) for c in range(32, 127)) + 'éèêàâçôûùîïÉÈÀ’«»·×→'

class TypefacePen(BasePen):
    def __init__(self, glyphset):
        super().__init__(glyphset); self.cmds = []
    def _moveTo(self, p): self.cmds += ['m', p[0], p[1]]
    def _lineTo(self, p): self.cmds += ['l', p[0], p[1]]
    def _qCurveToOne(self, c, p): self.cmds += ['q', p[0], p[1], c[0], c[1]]
    def _curveToOne(self, c1, c2, p): self.cmds += ['b', p[0], p[1], c1[0], c1[1], c2[0], c2[1]]
    def _closePath(self): pass

def main(src, dst):
    f = TTFont(src); gs = f.getGlyphSet(); cmap = f.getBestCmap(); hmtx = f['hmtx']
    glyphs = {}
    for ch in CHARS:
        name = cmap.get(ord(ch))
        if not name: continue
        pen = TypefacePen(gs); gs[name].draw(pen)
        xs = [v for i, v in enumerate(pen.cmds) if isinstance(v, (int, float))][0::2] or [0]
        glyphs[ch] = {'ha': hmtx[name][0], 'x_min': min(xs), 'x_max': max(xs),
                      'o': ' '.join(str(round(v)) if not isinstance(v, str) else v for v in pen.cmds)}
    head, hhea = f['head'], f['hhea']
    data = {'glyphs': glyphs, 'familyName': f['name'].getDebugName(1), 'ascender': hhea.ascent, 'descender': hhea.descent,
            'underlinePosition': f['post'].underlinePosition, 'underlineThickness': f['post'].underlineThickness,
            'boundingBox': {'xMin': head.xMin, 'yMin': head.yMin, 'xMax': head.xMax, 'yMax': head.yMax},
            'resolution': head.unitsPerEm, 'original_font_information': {'license': 'SIL Open Font License 1.1'}, 'cssFontWeight': 'bold', 'cssFontStyle': 'normal'}
    json.dump(data, open(dst, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
