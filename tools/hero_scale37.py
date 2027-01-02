"""Rebuild the playable hero scales using the same TFT baseline as classic_units19.
Run from Judgement-V37 with python tools/hero_scale37.py <game folder> <StormLib.dll> [--check].
"""
import ctypes as c
import json
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
sys.dont_write_bytecode = True
sys.path.insert(0, str(root.parent / 'Judgement/tools'))
from data_objects import units, source

def read(archive, entry):
    handle, stream = c.c_void_p(), c.c_void_p()
    if not lib.SFileOpenArchive(c.c_wchar_p(str(archive.resolve())), 0, 0x10100, c.byref(handle)):
        raise OSError(str(archive), c.get_last_error())
    try:
        if not lib.SFileOpenFileEx(handle, entry.encode(), 0, c.byref(stream)) or not stream.value:
            return b''
        try:
            size = lib.SFileGetFileSize(stream, None)
            if size == 0:  # Empty optional overlay, inherit the main Units table.
                return b''
            if not 0 < size < 20000000:
                raise ValueError(entry)
            data = c.create_string_buffer(size)
            got = c.c_uint()
            if not lib.SFileReadFile(stream, data, size, c.byref(got), None) or got.value != size:
                raise OSError(entry, c.get_last_error())
            return data.raw
        finally:
            lib.SFileCloseFile(stream)
    finally:
        lib.SFileCloseArchive(handle)

def model_scales(raw):
    table = {}
    x = y = 1
    for line in raw.decode('latin1').splitlines():
        if not line.startswith('C;'):
            continue
        for part in line.split(';')[1:]:
            if part.startswith('X'):
                x = int(part[1:])
            elif part.startswith('Y'):
                y = int(part[1:])
            elif part.startswith('K'):
                table.setdefault(y, {})[x] = part[1:].strip('"')
    key = next((k for k, v in table.get(1, {}).items() if v == 'modelScale'), None)
    return {row[1]:float(row[key]) for i, row in table.items() if i != 1 and 1 in row and key in row}

lib = c.WinDLL(sys.argv[2], use_last_error=True)
# StormLib exports C++ bool. Reading it as a 32-bit int can turn a failed
# open of a missing optional overlay into an invalid stream handle.
for api in ('SFileOpenArchive', 'SFileOpenFileEx', 'SFileReadFile', 'SFileCloseFile', 'SFileCloseArchive'):
    getattr(lib, api).restype = c.c_bool
lib.SFileGetFileSize.restype = c.c_uint32
base = Path(sys.argv[1]) / 'War3x.mpq'
game = root.parent / 'JDay199b.w3x'
if read(game, 'war3map.w3u') != (source / 'war3map.w3u').read_bytes():
    raise ValueError('Extracted object data does not match JDay199b.w3x')
defaults = {}
for archive, prefix in [(base, 'Units'), (base, r'Custom_V1\Units'), (game, 'Units')]:
    defaults.update(model_scales(read(archive, prefix + r'\UnitUI.slk')))
ids = json.loads(subprocess.check_output(['node', '--input-type=module', '-e',
    "import {HEROES} from './public/data.js'; console.log(JSON.stringify(HEROES.map(h=>h.id)))"], cwd=root))
if len(ids) != 78 or len(set(ids)) != 78:
    raise ValueError('Expected 78 distinct playable units')
values = []
for code in ids:
    row = units.get(code, {})
    value = row['usca'] if 'usca' in row else defaults[row.get('base', code)]
    if not 0 < value <= 10:
        raise ValueError(code)
    values.append(f'  {code}:{value:.5g},')
header = """// JDay199b war3map.w3u usca takes precedence over the original unit's
// UnitUI.slk modelScale. Values are factors on the unscaled MDX vertices.
// Generated from the 78 playable unit IDs by tools/hero_scale37.py.
export const heroScale37 = Object.freeze({
"""
result = header + '\n'.join(''.join(values[i:i+6]) for i in range(0, len(values), 6)) + '\n})\n'
target = root / 'public/heroScale37.js'
if '--check' in sys.argv:
    if target.read_text(encoding='utf8') != result:
        raise ValueError('heroScale37.js differs from the map')
else:
    target.write_text(result, encoding='utf8')
print('78/78 playable hero scales verified')
