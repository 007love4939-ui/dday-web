"""Build compact Classic combat data from the supplied JDay199b and TFT tables.

Usage: python tools/classic_units19.py "D:/Warcraft PTR" path/to/StormLib.dll
Uses the same Custom_V1 baseline and embedded overrides as read_hero_parents.py.
"""
import ctypes as c
import json
from pathlib import Path
import re
import sys

root = Path(__file__).resolve().parents[1]
sys.dont_write_bytecode = True
sys.path.insert(0, str(root.parent/'Judgement/tools'))
from data_objects import units, source, jass

lib = c.WinDLL(sys.argv[2], use_last_error=True)


def archive(path):
    handle = c.c_void_p()
    if not lib.SFileOpenArchive(c.c_wchar_p(str(path.resolve())), 0, 0x10100, c.byref(handle)):
        raise OSError(str(path), c.get_last_error())
    return handle


def read(handle, name):
    stream = c.c_void_p()
    if not lib.SFileOpenFileEx(handle, name.encode(), 0, c.byref(stream)):
        return b''
    try:
        length = lib.SFileGetFileSize(stream, None)
        if not 0 < length < 20000000:
            return b''
        data = c.create_string_buffer(length)
        n = c.c_uint()
        assert lib.SFileReadFile(stream, data, length, c.byref(n), None)
        return data.raw[:n.value]
    finally:
        lib.SFileCloseFile(stream)


def slk(raw):
    x = y = 1
    table = {}
    for line in raw.decode("latin1").splitlines():
        if not line.startswith('C;'):
            continue
        for token in line.split(';')[1:]:
            if token.startswith('X'):
                x = int(token[1:])
            elif token.startswith('Y'):
                y = int(token[1:])
            elif token.startswith('K'):
                table.setdefault(y, {})[x] = token[1:].strip('"')
    return {row[1]: {table[1][k]: v for k, v in row.items() if k in table[1]}
            for i, row in table.items() if i != 1 and 1 in row}


def number(value):
    if isinstance(value, str) and value.strip() in ('-', '_', ''):
        return 0
    n = round(float(value), 5)
    return int(n) if n.is_integer() else n


def read_tables():
    w = archive(Path(sys.argv[1])/'War3x.mpq')
    m = archive(root.parent/'JDay199b.w3x')
    try:
        for name in ('war3map.w3u', 'war3map.w3i'):
            assert read(m, name) == (source/name).read_bytes(), name
        assert read(m, r'scripts\war3map.j').decode('latin1').replace('\r', '\n') == jass
        prefix = 'Custom_V1\\Units\\'
        rows = {}
        for kind in ('UnitBalance', 'UnitWeapons'):
            for handle, path in ((w, 'Units\\'), (w, prefix), (m, 'Units\\')):
                for code, values in slk(read(handle, path+kind+'.slk')).items():
                    rows.setdefault(code, {}).update(values)
        multipliers = {}
        for handle, path in ((w, prefix+'MiscGame.txt'), (m, 'Units\\MiscGame.txt'), (m, 'war3mapMisc.txt')):
            for key, values in re.findall(r'^DamageBonus(\w+)=([0-9.,]+)', read(handle, path).decode('latin1'), re.M):
                multipliers[key.lower()] = list(map(number, values.split(',')))
        assert len(multipliers) == 7
        return rows, multipliers
    finally:
        lib.SFileCloseArchive(w)
        lib.SFileCloseArchive(m)


def placements():
    block = jass.split("set p=Player(5)\nset u=CreateUnit(p,'hctw'", 1)[1].split("set p=Player(15)", 1)[0]
    block = "set u=CreateUnit(p,'hctw'" + block
    groups = block.split("set p=Player(11)")
    assert len(groups) == 2
    for team, group in enumerate(groups):
        for code, x, y in re.findall(r"CreateUnit\(p,'(\w{4})',(-?[\d.]+),(-?[\d.]+),", group):
            yield team, code, number(x), number(y)


rows, multipliers = read_tables()
codes = set("""
hcas unp2 hbar usep h017 h018
hfoo ugho h005 u002 earc ohun e001 o003 hrif ucry h006 u003 hkni uabo h007 u004
ebal umtw hmpr uskm hhes nfel hcth n007 eshd ndqv e002 n009 nwzd nrvi nbld nfot
n008 n00B nssn nskm n006 n00A nbzd nbwm n00U n00W N010 nrel ntrv ntks nane
nplg nnws u00H u00I ntrd n018 ngrd nrwm nowe nsln nmgd nbdo Ecen Nmag n01Z n020
nsgb njgb nano nsbm e00L u00J n02M u00G n001 n00I n00E n00H n00G n00J u006 u007
""".split())
towers = []
for team, code, x, y in placements():
    # The invulnerable shop and ungarrisoned Burrows are not active towers.
    if code in ('hcas', 'unp2', 'hbar', 'usep', 'eden', 'otrb'):
        continue
    data = units.get(code, {})
    base = rows[data.get('base', code)]
    if number(data.get('uaen', base['weapsOn'])):
        towers.append([team, code, x, y])
        codes.add(code)

# Keep Warcraft object IDs separate from the smaller set of mobile render models.
columns = {
    'uhpm': 'HP', 'udef': 'def', 'umvs': 'spd', 'uhpr': 'regenHP', 'ua1b': 'dmgplus1',
    'ua1d': 'dice1', 'ua1s': 'sides1', 'ua1r': 'rangeN1', 'ua1c': 'cool1', 'uacq': 'acquire',
    'ua1t': 'atkType1', 'udty': 'defType', 'upgr': 'upgrades',
}
combat = {}
for code in sorted(codes):
    data = units[code]
    base = rows[data['base']]
    record = []
    for field, label in columns.items():
        value = data.get(field, base[label])
        if field == 'upgr':
            value = int(bool(set(value.split(',')) & {'Rhme', 'Rume'}))
        elif field not in ('ua1t', 'udty'):
            value = number(value)
        record.append(value)
    combat[code] = record

def compact(value):
    return json.dumps(value, separators=(',', ':'))


out = [
    '// Generated by tools/classic_units19.py from JDay199b + Custom_V1.',
    '// HP, armor, speed, regen/s, base damage, dice, sides, range, cooldown, acquisition, attack, defense, melee upgrade.',
    'export const unitRows = {',
    *[f"  {key}:{compact(value)}," for key, value in combat.items()],
    '}',
    '// Player 5 and 11 defensive weapons only. Bases and barracks are placed separately.',
    'export const defenses = [',
    *[f"  {compact(value)}," for value in towers],
    ']',
    '// small, medium, large, fort, normal, hero, divine, none.',
    'export const damageFactors = {',
    *[f"  {key}:{compact(value)}," for key, value in multipliers.items()],
    '}',
]
(root/'public/classicUnits19.js').write_text('\n'.join(out)+'\n', encoding='utf8')
print(len(combat), 'units,', len(towers), 'defenses', {code:sum(t[1]==code for t in towers) for code in sorted(set(t[1] for t in towers))})
