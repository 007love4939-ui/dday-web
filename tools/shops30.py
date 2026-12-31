"""Bake static stand meshes for JDay199b vendors from the supplied Classic files.

Run from Judgement-V30 with Python + Pillow and Node.js. Optional arguments are
the game directory and the path to StormLib.dll. Use --bake-only to reuse
shopSources30.json and only read the supplied Classic ZIP for geometry/skins.
"""
from base64 import b64encode
from struct import pack
import ctypes as c
import json
from pathlib import Path
import re
import subprocess
import sys
from zipfile import ZipFile

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT.parent/'Judgement/tools'))
from data_objects import units, jass, source
from models_tex import decode, norm
from PIL import Image

CLASSIC = Path(sys.argv[1] if len(sys.argv)>1 else 'D:/Warcraft PTR')
if '--bake-only' not in sys.argv:
    lib = c.WinDLL(sys.argv[2] if len(sys.argv)>2 else 'D:/Warcraft_III_Asset_Extractor_v0.1/StormLib.dll')
DEST = ROOT/'public/assets/shops30'


def archive(path):
    h = c.c_void_p()
    if not lib.SFileOpenArchive(c.c_wchar_p(str(path.resolve())),0,0x10100,c.byref(h)):
        raise RuntimeError(str(path))
    return h


def read(h, name):
    f = c.c_void_p()
    if not lib.SFileOpenFileEx(h,name.replace('/','\\').encode(),0,c.byref(f)):
        return b''
    try:
        n = lib.SFileGetFileSize(f,None)
        if n <= 0: return b''
        assert n < 20_000_000
        buf = c.create_string_buffer(n)
        done = c.c_uint()
        assert lib.SFileReadFile(f,buf,n,c.byref(done),None) and done.value == n
        return buf.raw[:n]
    finally:
        lib.SFileCloseFile(f)


def slk(raw):
    x = y = 1
    table = {}
    for line in raw.decode('latin1').splitlines():
        if not line.startswith('C;'):
            continue
        for token in line.split(';')[1:]:
            if token.startswith('X'):
                x = int(token[1:])
            elif token.startswith('Y'):
                y = int(token[1:])
            elif token.startswith('K'):
                table.setdefault(y,{})[x] = token[1:].strip('"')
    return {row[1]:{table[1][k]:v for k,v in row.items() if k in table[1]}
            for i,row in table.items() if i!=1 and 1 in row}


def generate():
    mapfile, expansion, base = [archive(p) for p in
        (ROOT.parent/'JDay199b.w3x',CLASSIC/'War3x.mpq',CLASSIC/'War3.mpq')]
    try:
        assert read(mapfile,'war3map.w3u') == (source/'war3map.w3u').read_bytes()
        ui = {}
        for h,prefix in [(base,''),(expansion,''),(expansion,'Custom_V1/'),(mapfile,'')]:
            for code,row in slk(read(h,prefix+'Units/UnitUI.slk')).items():
                ui.setdefault(code,{}).update(row)

        codes = [code for code in re.findall(r"CreateUnit\(p,'(\w{4})',",jass)
                 if units.get(code,{}).get('usei') or units.get(code,{}).get('useu')]
        assert len(codes)==24 and len(set(codes))==22
        specs = {}
        for code in dict.fromkeys(codes):
            u = units[code]
            row = ui[u['base']]
            name = u.get('umdl') or row['file']
            path = re.sub(r'\.mdl$','',name,flags=re.I)+'.mdx'
            specs[code] = {'model':path.replace('\\','/'),
                           'scale':round(float(u.get('usca',row['modelScale'])),4),
                           'base':u['base']}
            assert not read(mapfile,path), 'New map override: '+path
        (ROOT/'tools/shopSources30.json').write_text(json.dumps(specs,indent=2),encoding='utf8')
    finally:
        for h in mapfile, expansion, base:
            lib.SFileCloseArchive(h)


def bake():
    specs = json.loads((ROOT/'tools/shopSources30.json').read_text(encoding='utf8'))
    aliases = {}
    payload = {}
    with ZipFile(ROOT.parent/'WC3_Classic_Assets_1.zip') as z:
        files = {norm(k):k for k in z.namelist()}

        def raw(path):
            return z.read(files[norm(path)])

        for code,row in specs.items():
            path = row['model']
            key = aliases.setdefault(path,code)
            row['key'] = key
            if key == code:
                payload[key] = b64encode(raw(path)).decode()
        assert len(payload)==20
        result = subprocess.run(['node','tools/shops30.mjs'],input=json.dumps(payload).encode(),
                                cwd=ROOT,stdout=subprocess.PIPE,check=True)
        meshes = json.loads(result.stdout)
        # Reserve four cells for the 512x512 Night Elf building. Allocate
        # four replicated edge pixels per side to isolate neighbouring mipmaps.
        atlas = Image.new('RGBA',(2048,1024))
        textures = {path:decode(raw(path)) for mesh in meshes.values()
                    for layer in mesh['layers'] for path in [layer['path']]}
        grid = [(x,y) for y in range(4) for x in range(8) if x>=2 or y>=2]
        tiles = {}
        assert len(textures)<=len(grid)+1 and sum(img.width>256 for img in textures.values())==1
        for path,img in textures.items():
            large = img.width>256
            x,y = (0,0) if large else grid.pop(0)
            size = 512 if large else 256
            tile = img.resize((size-8,size-8),Image.Resampling.LANCZOS)
            # Pad the skin with the nearest edge rather than empty alpha.
            padded = Image.new('RGBA',(size,size))
            padded.paste(tile,(4,4))
            for i in range(4):
                padded.paste(tile.crop((0,0,1,size-8)),(i,4))
                padded.paste(tile.crop((size-9,0,size-8,size-8)),(size-1-i,4))
            for i in range(4):
                padded.paste(padded.crop((0,4,size,5)),(0,i))
                padded.paste(padded.crop((0,size-5,size,size-4)),(0,size-1-i))
            atlas.paste(padded,(x*256,y*256))
            tiles[path] = (x*256+4.5,y*256+4.5,size-9)

    vertices,indices = [],[]
    metadata = {'units':{},'meshes':{}}
    for code,row in specs.items():
        metadata['units'][code] = [row['key'],row['scale']]
    for code,mesh in meshes.items():
        groups = []
        for layer in sorted(mesh['layers'],key=lambda a:a['blend']):
            blend = layer['blend']
            if not groups or groups[-1][0] != blend:
                groups.append([blend,len(indices),0])
            groups[-1][2] += len(layer['faces'])
            off = len(vertices)//10
            ox,oy,span = tiles[layer['path']]
            for x,y,z,nx,ny,nz,u,v in layer['vertices']:
                px = ox+span*min(1,max(0,u))
                py = oy+span*min(1,max(0,v))
                vertices.extend([round(x*16),round(y*16),round(z*16),
                                 round(nx*32766),round(ny*32766),round(nz*32766),
                                 round(px*15),round(py*15),layer['mode'],round(layer['alpha']*255)])
            indices.extend([i+off for i in layer['faces']])
        metadata['meshes'][code] = groups
        print(code,mesh['name'],mesh['extent'],sum(g[2] for g in groups)//3,'tris')
    assert len(vertices)%10==0 and len(indices)%3==0 and max(indices)<len(vertices)//10<=65535
    metadata['count'] = len(vertices)//10
    header = json.dumps(metadata,separators=(',',':')).encode()
    if len(header)%2:header += b' '
    data = (pack('<I',len(header)) + header + pack(f'<{len(vertices)}h',*vertices)
            + pack(f'<{len(indices)}H',*indices))
    DEST.mkdir(parents=True,exist_ok=True)
    (DEST/'buildings.bin').write_bytes(data)
    atlas.save(DEST/'buildings.webp',quality=95,method=6,exact=True)
    print(len(meshes),'stand meshes,',len(textures),'skins,',len(vertices)//10,'verts,',len(indices)//3,'tris')


if __name__=='__main__':
    if '--bake-only' not in sys.argv:
        generate()
    bake()
