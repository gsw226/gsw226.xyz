"""Cut the two fonts down to the characters the pages use. Run again after changing any text.

    python3 scripts/fonts.py <folder with the original fonts>    (needs: fonttools, brotli)
"""
import re
import sys
from pathlib import Path

from fontTools import subset

root = Path(__file__).resolve().parent.parent
source = Path(sys.argv[1]).expanduser()
html = "".join((root / page).read_text() for page in ("index.html", "404.html"))
ascii_ = "".join(map(chr, range(32, 127)))
titles = "".join(re.findall(r"<h[12][^>]*>(.*?)</h", html))


def cut(name, out, text, family=None):
    options = subset.Options(flavor="woff2", layout_features=["*"], name_IDs=["*"], notdef_outline=True)
    font = subset.load_font(str(source / name), options)
    s = subset.Subsetter(options)
    s.populate(text=text)
    s.subset(font)
    if family:
        for record in font["name"].names:
            if record.nameID in (1, 3, 4, 6, 16):
                record.string = family
        if "CFF " in font:
            cff = font["CFF "].cff
            cff.fontNames[0] = family
            cff.topDictIndex[0].FullName = cff.topDictIndex[0].FamilyName = family
    subset.save_font(font, str(root / "fonts" / out), options)


cut("Paperlogy-6SemiBold.ttf", "title.woff2", ascii_ + titles)
# The license reserves the name "Pretendard", so a changed copy has to carry another one.
cut("Pretendard-Regular.otf", "body.woff2", ascii_ + html, family="GswBody")
