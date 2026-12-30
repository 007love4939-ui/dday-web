"""Convert the supplied War3 classic UI resources to their full-resolution RGBA pixels."""
from pathlib import Path
from struct import unpack_from
from zipfile import ZipFile
from PIL import Image

root = Path(__file__).resolve().parents[1]
out = root / 'public/assets/icons'
with ZipFile(root.parent / 'Icons-UI.zip') as archive:
    for kind in ('Gold', 'Lumber'):
        for name in (f'Feedback/Resources/Resource{kind}', f'Widgets/ToolTips/Human/ToolTip{kind}Icon'):
            b = archive.read(f'Icons-UI/War3/UI/{name}.blp')
            encoding, alpha, w, h, _, _, offset = unpack_from('<7I', b, 4)
            assert b[:4] == b'BLP1' and (encoding, alpha, w, h) == (1, 8, 32, 32)
            assert unpack_from('<I', b, 92)[0] == w*h*2
            # BLP1 keeps an 8-bit opacity plane after the palette indices.
            # The fourth byte in each palette entry is unused.
            rgb = [b[i:i+3][::-1] for i in range(156, 1180, 4)]
            indices = b[offset:offset+w*h]
            opacity = b[offset+w*h:offset+2*w*h]
            pixels = b''.join(rgb[idx]+bytes([a]) for idx, a in zip(indices, opacity))
            dest = out / (Path(name).name+'.png')
            Image.frombytes('RGBA', (w,h), pixels).save(dest, optimize=True)
            with Image.open(dest) as png:
                assert png.tobytes() == pixels
            print(dest.name, dest.stat().st_size)
