"""Read only the ancestor fields needed for the 78 playable heroes.
Run with Python on Windows. Pass the Warcraft folder and StormLib DLL as arguments.
The output is a small, reviewable numeric reference for ability_build.py.
"""
from pathlib import Path
import ctypes as c
import re, sys, json
root=Path(__file__).resolve().parents[1]
sys.dont_write_bytecode=True
sys.path.insert(0,str(root.parent/'Judgement/tools'))
from data_objects import units, source
lib=c.WinDLL(sys.argv[2],use_last_error=True)
def archive(path):
    h=c.c_void_p()
    path=str(Path(path).resolve())
    for p in [c.c_wchar_p(path)]:
        if lib.SFileOpenArchive(p,0,0x100|0x10000,c.byref(h)):
            return h
    raise OSError(path,c.get_last_error())
def read(h,name):
    f=c.c_void_p()
    if not lib.SFileOpenFileEx(h,name.encode(),0,c.byref(f)): return b''
    try:
        n=lib.SFileGetFileSize(f,None)
        if not 0<n<20000000:return b""
        data=c.create_string_buffer(n)
        k=c.c_uint()
        assert lib.SFileReadFile(f,data,n,c.byref(k),None)
        return data.raw[:k.value]
    finally:lib.SFileCloseFile(f)

def slk(raw):
    x=y=1
    table={}
    for line in raw.decode("latin1").splitlines():
        if not line.startswith("C;"):continue
        for key in line.split(';')[1:]:
            if key.startswith('X'): x=int(key[1:])
            elif key.startswith('Y'): y=int(key[1:])
            elif key.startswith('K'):
                value=key[1:].strip('"')
                table.setdefault(y,{})[x]=value
    return {r[1]:{table[1][k]:v for k,v in r.items() if k in table[1]} for i,r in table.items() if i!=1 and 1 in r}

def number(value):
    n=round(float(value),5)
    return int(n) if n.is_integer() else n

def fields(raw):
    return {k:v for k,v in re.findall(r'^(\w+)=([^\n\r]+)',raw.decode('latin1'),re.M)}
ids=[h['id'] for h in json.loads((root/'public/data.js').read_text('utf8').split('HEROES = ')[1].split('];')[0]+']')]
bases=sorted({units[k]['base'] for k in ids})
assert len(ids)==78
m=archive(root.parent/'JDay199b.w3x')
w=archive(Path(sys.argv[1])/'War3x.mpq')
try:
    for name in ('war3map.w3u','war3map.w3a','war3map.w3i','war3mapMisc.txt'):
        assert read(m,name)==(source/name).read_bytes(),name
    # TFT default dataset on a non-melee map uses custom game tables.
    i=(source/'war3map.w3i').read_bytes()
    start=12
    for _ in range(4): start=i.index(0,start)+1
    off=start+8*4+4*4+2*4+4+1+4
    for _ in range(4): off=i.index(0,off)+1
    dataset=int.from_bytes(i[off:off+4],'little')
    print('Game data set:',dataset,'map flags:',hex(int.from_bytes(i[start+56:start+60],'little')))
    assert dataset==0
    prefix='Custom_V1\\Units\\'
    def grid(filename,keys):
        name='Units\\'+filename+'.slk'
        table=slk(read(w,prefix+filename+'.slk'))
        current=slk(read(w,name))
        embedded=slk(read(m,name))
        print(filename,'embedded:',len(embedded),'custom:',len(table),'current:',len(current))
        result={}
        for uid in bases:
            row={**current.get(uid,{}),**table.get(uid,{}),**embedded.get(uid,{})}
            result[uid]={}
            for key in keys:
                value=row[key]
                if table.get(uid,{}).get(key)!=current.get(uid,{}).get(key) and any(units[k]['base']==uid and keys[key] not in units[k] for k in ids):
                    print('Inherited difference',uid,key,value,'vs',current[uid].get(key))
                result[uid][keys[key]]=value.lower() if key=='Primary' else number(value)
        return result
    data=grid('UnitBalance',dict(Primary='upra',STR='ustr',AGI='uagi',INT='uint',STRplus='ustp',AGIplus='uagp',INTplus='uinp',HP='uhpm',manaN='umpm',regenHP='uhpr',regenMana='umpr',**{'def':'udef'},spd='umvs'))
    weapons=grid('UnitWeapons',dict(dmgplus1='ua1b',dice1='ua1d',sides1='ua1s',cool1='ua1c',rangeN1='ua1r'))
    for k in data:data[k].update(weapons[k])
    misc=fields(read(w,prefix+'MiscGame.txt'))
    inherited=fields(read(m,r'Units\MiscGame.txt'))
    misc.update(inherited)
    keys='AgiDefenseBase StrRegenBonus IntRegenBonus StrAttackBonus NeedHeroXP NeedHeroXPFormulaA NeedHeroXPFormulaB NeedHeroXPFormulaC DefenseArmor'.split()
    out={'ancestors':data,'misc':{k:number(misc[k]) for k in keys}}
    print('Map XP and stats',out['misc'])
    print('Map misc',list(inherited))
    (root/'tools/heroParents19.json').write_text(json.dumps(out,indent=2)+'\n',encoding='utf8')
finally:
    lib.SFileCloseArchive(m)
    lib.SFileCloseArchive(w)
