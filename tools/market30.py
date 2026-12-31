"""Read JDay199b shops, object overrides and the inherited TFT Custom_V1 fields.

Run on Windows with the supplied map and Classic archives next to the project.
python -B tools/market30.py "D:/Warcraft PTR" "D:/Warcraft_III_Asset_Extractor_v0.1/StormLib.dll"
"""
from pathlib import Path
import ctypes as c
from contextlib import contextmanager
from io import BytesIO
import json
import os
import re
import sys

root = Path(__file__).resolve().parents[1]
sys.dont_write_bytecode = True
sys.path.insert(0, str(root.parent/'Judgement/tools'))
from data_objects import jass, units, items, abilities, source
import data_icons as art
from data_custom import load

public = root/'public'
game = Path(sys.argv[1])
os.environ['STORMLIB'] = sys.argv[2]
lib = c.WinDLL(sys.argv[2], use_last_error=True)


@contextmanager
def archive(path):
    handle = c.c_void_p()
    if not lib.SFileOpenArchive(c.c_wchar_p(str(path.resolve())), 0, 0x100, c.byref(handle)):
        raise OSError(c.get_last_error(), str(path))
    try:
        yield handle
    finally:
        lib.SFileCloseArchive(handle)


def read(handle, filename):
    stream = c.c_void_p()
    if not lib.SFileOpenFileEx(handle, filename.encode(), 0, c.byref(stream)):
        return b''
    try:
        size = lib.SFileGetFileSize(stream, None)
        # Optional map overrides may be empty or have an invalid file size.
        if not 0 < size < 20_000_000:
            return b''
        buf, length = c.create_string_buffer(size), c.c_uint()
        assert lib.SFileReadFile(stream, buf, size, c.byref(length), None) and length.value == size
        return buf.raw
    finally:
        lib.SFileCloseFile(stream)


def number(value):
    if str(value).strip() in ('-', '_', ''):
        return 0
    n = round(float(value), 5)
    return int(n) if n.is_integer() else n


def slk(raw):
    x = y = 1
    table = {}
    for line in raw.decode('latin1').splitlines():
        if line.startswith('C;'):
            for key in line.split(';')[1:]:
                if key.startswith('X'):
                    x = int(key[1:])
                elif key.startswith('Y'):
                    y = int(key[1:])
                elif key.startswith('K'):
                    table.setdefault(y, {})[x] = key[1:].strip('"')
    return {r[1]: {table[1][k]: v for k, v in r.items() if k in table[1]}
            for i, r in table.items() if i != 1 and 1 in r}


def profile(raw):
    rows = {}
    entry = {}
    for line in raw.decode('cp1252', 'replace').splitlines():
        if line.startswith('[') and ']' in line:
            entry = rows.setdefault(line[1:].split(']')[0], {})
        elif '=' in line and not line.startswith('//'):
            k, v = line.split('=', 1)
            entry[k.lower()] = v.strip().strip('"')
    return rows


def baseline():
    with archive(game/'War3x.mpq') as w, archive(root.parent/'JDay199b.w3x') as m:
        for name in ('war3map.w3u', 'war3map.w3t', 'war3map.w3a'):
            assert read(m, name) == (source/name).read_bytes()
        assert read(m, r'scripts\war3map.j').decode('latin1').replace('\r', '\n') == jass
        data = {}
        tables = ('UnitBalance','UnitData','UnitUI','UnitWeapons','UnitAbilities','ItemData','AbilityData')
        profiles = ('HumanUnit','OrcUnit','UndeadUnit','NightElfUnit','NeutralUnit','CampaignUnit','Item')
        for handle, prefix in [(w,'Units\\'),(w,'Custom_V1\\Units\\'),(m,'Units\\')]:
            for table in tables:
                blob = read(handle, prefix+table+'.slk')
                if blob:
                    for code, row in slk(blob).items():
                        data.setdefault(code, {}).update(row)
            for race in profiles:
                for kind in ('Func','Strings'):
                    blob = read(handle, prefix+race+kind+'.txt')
                    if blob:
                        for code, row in profile(blob).items():
                            data.setdefault(code, {}).update(row)
        return data


classic = baseline()
# Load custom icons from the map first. Reuse PNGs already in the project
# only when the decoded image bytes also match.
load()
icons = {}
existing = {}
for folder in ('icons','equip'):
    for file in (public/'assets'/folder).glob('*.png'):
        existing.setdefault(file.name.casefold(), []).append(file)


def icon(path):
    if not art.available(path):
        print('Unavailable art',path)
        return ''
    filename = Path(art.icon(path)).name
    if filename in icons:
        return icons[filename]
    _, image = next(art._images([art._key(path)]))
    buf = BytesIO()
    image.save(buf, 'PNG')
    data = buf.getvalue()
    for file in existing.get(filename.casefold(), []):
        if file.read_bytes() == data:
            break
    else:
        file = public/'assets/market30'/filename
        file.parent.mkdir(exist_ok=True)
        if not file.exists() or file.read_bytes() != data:
            file.write_bytes(data)
    icons[filename] = file.relative_to(public).as_posix()
    return icons[filename]


# Resolve references in inherited ability tooltips against the map edits.
ability_fields = {'Cool1':'acdn', 'Dur1':'adur', 'HeroDur1':'ahdu', 'Rng1':'aran',
                  'Area1':'aare', 'Cast1':'acas'}


def clean(text):
    def expand(m):
        code, key, percent = m.groups()
        value = classic.get(code, {}).get(key)
        changes = abilities.get(code, {})
        field = ability_fields.get(key)
        if code == 'APrl' and key == 'DataA1':
            field = 'Hre1'
        if field in changes:
            value = changes[field]
        if value is None:
            print('Missing parameter',m[0])
            return m[0]
        return str(number(number(value)*100) if percent else number(value))
    text = re.sub(r'<(\w{4}),(\w+)(,%)?>', expand, text)
    text = re.sub(r'\|c[0-9a-f]{8}|\|r', '', text, flags=re.I)
    return ' '.join(text.replace('|n',' ').split())


def split(text):
    return [c for c in text.split(',') if c and c != '_']


# Keep equivalent stores in the same order on either side of the B menu.
labels = {
    'ngme':'Sách', 'ndrz':'Rồng đồng', 'ndrk':'Rồng đen',
    'h009':'Rèn đồ', 'o005':'Rèn đồ',
    'eden':'Ngọc', 'utom':'Ngọc',
    'h01C':'Ghép đồ', 'h01D':'Ghép đồ',
    'n005':'Hồi phục', 'n01W':'Hồi phục',
    'ngad':'Vật phẩm',
    'n01X':'Bảo vật', 'u00D':'Bảo vật',
    'n00F':'Tế đàn', 'usap':'Tế đàn',
    'n02J':'Cường binh', 'n02I':'Cường binh',
    'n02C':'Phòng thủ', 'n02D':'Phòng thủ',
    'nmer':'Lính thuê', 'n01C':'Lính thuê',
    'nefm':'Viện quân', 'npgf':'Viện quân'
}


def site(code, x, y):
    mod = units[code]
    base = classic[mod['base']]
    team = int(x > 0)
    identity = code+str(team) if code in ('ngme','ngad') else code
    name = clean(mod.get('unam') or base['name'])
    return dict(id=identity, code=code, x=x, y=y, team=team, name=name,
                label=labels[code], model=code, icon=icon(mod.get('uico') or base.get('art','')),
                items=split(mod.get('usei','')), units=split(mod.get('useu','')))


sites, dragons = [], []
for ref, code, x, y in re.findall(r"set (\w+)=CreateUnit\(p,'(\w{4})',(-?[\d.]+),(-?[\d.]+),270\.\)",jass):
    mod = units.get(code,{})
    if not mod.get('usei') and not mod.get('useu'):
        continue
    rec = site(code,number(x),number(y))
    sites.append(rec)
    if code == 'ngme':
        replacement = re.search(r"ReplaceUnitBJ\("+ref+r",'(\w{4})',2\)",jass)[1]
        dragons.append(site(replacement,rec['x'],rec['y']))
sites.sort(key=lambda r: (r['team'], list(labels).index(r['code'])))
dragons.sort(key=lambda r: r['team'])
assert len(sites) == 24 and len(dragons) == 2
assert len({s['id'] for s in sites + dragons}) == 26
assert [s['code'] for s in dragons] == ['ndrz','ndrk']
for s in sites + dragons:
    print(s['id'],s['name'],s['x'],s['y'],s['items'],s['units'])


def good(code, unit):
    mod = (units if unit else items).get(code, {'base':code})
    base = classic[mod['base']]

    def numeric(field, key):
        return number(mod[field] if field in mod else base[key])

    def value(a,b,key):
        return numeric(a if unit else b,key)

    name = clean(mod.get('unam') or base['name'])
    # Wood tomes inherit a +1 tooltip although the map assigns +2 abilities.
    # Use the original tooltip for the corresponding +2 tome in this case.
    tooltip_source = {'tint':'tin2', 'tdex':'tdx2', 'tstr':'tst2'}.get(code,mod['base'])
    desc = clean(mod.get('utub',classic[tooltip_source].get('ubertip','')) or mod.get('ides') or
                 mod.get('utip') or base.get('description') or name)
    if code in ('flag','oflg'):
        assert 'return(udg_gdFlagCount<5)' in jass and 'return(udg_darkFlagCount<5)' in jass
        desc = desc.replace('Max 3 Flags.', 'Max 5 Flags.')
    image = icon(mod.get('uico' if unit else 'iico') or base.get('art',''))
    abilities = split(mod.get('uabi' if unit else 'iabi', base.get('abilList','')))
    row = dict(id=code,base=mod['base'],name=name,icon=image,unit=unit,
               gold=value('ugol','igol','goldcost'),wood=value('ulum','ilum','lumbercost'),
               stock=value('usma','isto','stockMax'),regen=value('usrg','istr','stockRegen'),
               start=value('usst','isst','stockStart'),desc=desc,abilities=abilities,
               charges=0 if unit else numeric('iuse','uses'))
    if unit:
        damage = numeric('ua1b','dmgplus1')
        dice, sides = numeric('ua1d','dice1'), numeric('ua1s','sides1')
        enabled = numeric('uaen','weapsOn') & 1
        row['stats'] = dict(
            hp=numeric('uhpm','HP'), mp=numeric('umpm','manaN'), armor=numeric('udef','def'),
            level=numeric('ulev','level'), acquisition=numeric('uacq','acquire'),
            hpRegen=numeric('uhpr','regenHP'), speed=numeric('umvs','spd'),
            range=numeric('ua1r','rangeN1'), damage=(damage+dice*(1+sides)/2) if enabled else 0,
            baseDamage=damage,dice=dice,sides=sides,cooldown=numeric('ua1c','cool1'),
            attackType=mod.get('ua1t',base.get('atkType1','normal')),
            defenseType=mod.get('udty',base['defType']),flying=mod.get('umvt',base['movetp'])=='fly'
        )
    return row


goods = {}
for rec in sites+dragons:
    for kind in ('items','units'):
        for code in rec[kind]:
            if code not in goods:
                goods[code] = good(code,kind=='units')
for d in goods.values():
    print(d['id'],d['name'],d['gold'],d['wood'],d['stock'],d['regen'],d['start'],d['charges'],d['abilities'])
assert all(r['icon'] and r['desc'] and r['name'] for r in goods.values())
assert all(s['icon'] for s in sites+dragons)
assert all(r['stock'] > 0 and r['regen'] > 0 for r in goods.values())
assert not any('<' in r['desc'] for r in goods.values())
assert len(goods) == 156 and sum(g['unit'] for g in goods.values()) == 45


def compact(row):
    return json.dumps(row,ensure_ascii=False,separators=(',',':'))


out = [
    '// Generated by tools/market30.py from JDay199b, its overrides and TFT Custom_V1.',
    'export const sites30 = [',
    *['  '+compact(s)+',' for s in sites],
    ']',
    'export const dragons30 = [',
    *['  '+compact(s)+',' for s in dragons],
    ']',
    'export const goods30 = {',
    *['  '+k+':'+compact(row)+',' for k,row in sorted(goods.items())],
    '}'
]
(public/'marketData30.js').write_bytes(('\n'.join(out)+'\n').encode('utf8'))
print(len(goods),'goods,',sum(d['unit'] for d in goods.values()),'hires,',len(icons),'unique icons.')
