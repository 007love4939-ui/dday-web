"""Rebuild V39 troop skills with Python and StormLib on the owner's PC.
Run tools/creep_skills39.py "D:/Warcraft PTR" path/to/StormLib.dll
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



from data_objects import abilities
w=archive(Path(sys.argv[1])/'War3x.mpq')
m=archive(root.parent/'JDay199b.w3x')
for name in ('war3map.w3u','war3map.w3a','war3map.w3i'):
    assert read(m,name) == (source/name).read_bytes(), name
assert read(m,r'scripts\war3map.j').decode('latin1').replace('\r','\n')==jass

def merged(kind):
    rows={}
    for h,path in [(w,'Units\\'),(w,'Custom_V1\\Units\\'),(m,'Units\\')]:
        for k,v in slk(read(h,path+kind+'.slk')).items():
            rows.setdefault(k,{}).update(v)
    return rows

ua,ub,ud,ad,meta,weapons=[merged(k) for k in
    ('UnitAbilities','UnitBalance','UnitData','AbilityData','AbilityMetaData','UnitWeapons')]
req={}
for faction in ('Human','Undead','Orc','NightElf','Neutral','Common','Item','Campaign'):
    for h,prefix in [(w,'Units\\'),(w,'Custom_V1\\Units\\'),(m,'Units\\')]:
        data=read(h,prefix+faction+'AbilityFunc.txt').decode('latin1')
        for k,v in re.findall(r'^\[(\w{4})\]\s*([^[]*)',data,re.M):
            for tech in re.findall(r'^Requires=([a-zA-Z0-9]+)',v,re.M):
                req[k]=tech
lib.SFileCloseArchive(w)
lib.SFileCloseArchive(m)
army='hfoo ugho h005 u002 earc ohun e001 o003 hrif ucry h006 u003 hkni uabo h007 u004 ebal umtw hmpr uskm hhes nfel hcth n007 eshd ndqv e002 n009 nwzd nrvi nbld nfot n008 n00B nssn nskm n006 n00A nbzd nbwm n00U n00W N010 nrel ntrv ntks nane nplg nnws u00H u00I ntrd n018 ngrd nrwm nowe nsln nmgd nbdo Ecen Nmag n01Z n020 nsgb njgb nano nsbm e00L u00J n02M u00G n001 n00I n00E n00H n00G n00J u006 u007 n019'.split()
mercenaries='u00H hpea nfgb nhrw ocat ngst nftb nfsp nogm zhyd nomg nC09 nhew nsnp nnrg nrdk ndqt ngsp h00J n00Y n021 e00D h013 u00I h00R n01D n01E o009 n01F n01H n01I n01J z000 n01K ncpn n01M n01N n01O n01P n01R h00Z n01S e00C o00A u00E'.split()
summons='nspd ninf nba2 efon nsel'.split()
def raw(s):
    return re.findall(r'[a-zA-Z0-9]{4}',str(s))
def num(v):
    try:return number(v)
    except ValueError:return v.strip()
roster={}
for code in sorted(set(army+mercenaries+summons)):
    u=units.get(code,{})
    base=u.get('base',code)
    b=ub[base]
    a=ua[base]
    skills=raw(u.get('uabi',a.get('abilList','')))
    hero=raw(u.get('uhab',a.get('heroAbilList','')))
    types=u.get('utyp',b.get('type','')).lower().split(',')
    intel=num(u.get('uint',b.get('INT',0)))
    mp=num(u.get('umpm',b.get('manaN',0)))+intel*15
    initial=num(u.get('umpi',b.get('mana0',0)))
    regen=round(num(u.get('umpr',b.get('regenMana',0)))+intel*.05,6)
    data={'base':base,'skills':skills,'level':num(u.get('ulev',b['level'])),
          'mana':mp,'initial':min(initial,mp),'regen':regen}
    if hero:data['learn']=hero
    for key,val in [('flying',u.get('umvt',ud[base].get('movetp'))=='fly'),
                    ('mechanical','mechanical' in types),('undead','undead' in types)]:
        if val:data[key]=True
    auto=u.get('uaut',a.get('auto',''))
    if auto in skills:data['auto']=auto
    if code in summons:
        wp=weapons[base]
        data['stats']=[num(u.get(k,b.get(t,wp.get(t,0)))) for k,t in
          [('uhpm','HP'),('ua1b','dmgplus1'),('ua1d','dice1'),('ua1s','sides1'),
           ('ua1r','rangeN1'),('umvs','spd'),('udef','def'),('ua1c','cool1'),
           ('ua1t','atkType1'),('udty','defType'),('uhpr','regenHP')]]
    weapon=weapons[base]
    data['castPoint']=num(u.get('ucpt',weapon.get('castpt',0)))
    data['backswing']=num(u.get('ucbs',weapon.get('castbsw',0)))
    data['cargo']=num(u.get('ucar',ud[base].get('cargoSize',0)))
    data['vision']=[num(u.get('usid',b.get('sight',800))),num(u.get('usin',b.get('nsight',800)))]
    data['corpse']=bool(int(num(u.get('udea',ud[base].get('deathType',0))))&1)
    if 'Aimp' in skills:
        data['spill']=[num(weapon.get(k,0)) for k in ('spillDist1','spillRadius1','damageLoss1')]
    roster[code]=data

spells={}
for key in sorted({a for row in roster.values() for a in row['skills']+row.get('learn',[])}):
    mod=abilities.get(key,{})
    base=mod.get('base',key)
    row=ad[base]
    data={'base':base,'engine':row['code']}
    for label,field,col in [('cost','amcs','Cost'),('cd','acdn','Cool'),('range','aran','Rng'),
          ('area','aare','Area'),('duration','adur','Dur'),('hero','ahdu','HeroDur'),
          ('cast','acas','Cast'),('targets','atar','targs')]:
        value=mod.get(field,row.get(col+'1',0))
        data[label]=value if label=='targets' else num(value)
    tech=mod.get('areq',req.get(base,''))
    if tech:
        data['requires']=tech
        data['check']=int(mod.get('achd',row.get('checkDep',1)))
        if tech in ('Rhpt','Rost') and key in ('Ainf','Ablo'):data['requiresLevel']=2
    if row.get('UnitID1','').strip() not in ('','-','_'):data['unit']=row['UnitID1']
    for letter in 'ABCDEFGHI':
        v=num(row.get('Data'+letter+'1',0))
        if v:data[letter]=v
    for k,v in mod.items():
        field=meta.get(k,{})
        if field.get('field')=='Data' and field.get('data','0') in list('123456789'):
            data['ABCDEFGHI'[int(field['data'])-1]]=num(v)
    spells[key]=data
def table(name,rows):
    return 'export const '+name+' = {\n'+''.join('  '+key+':'+json.dumps(v,ensure_ascii=False,separators=(',',':'))+',\n' for key,v in rows.items())+'}\n'
out='// Generated by tools/creep_skills39.py from JDay199b and TFT Custom_V1. Spell fields at rank 1.\n'
out+=table('troops39',roster)+table('spells39',spells)
player_tech={}
for player,upgrade,count in re.findall(r"SetPlayerTechResearched\(Player\((\d+)\),'(\w{4})',(\d+)\)",jass):
    player_tech.setdefault(player,{})[upgrade]=int(count)
out+='export const tech39 = '+json.dumps(player_tech,separators=(',',':'))+'\n'
out+='export const waveCodes39 = '+json.dumps(army)+'\n'
(root/'public/creepData39.js').write_text(out,encoding='utf8')
print(len(army),'army and event IDs,',len(roster),'total unit IDs,',len(spells),'skill IDs')
