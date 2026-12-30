from pathlib import Path
import sys,hashlib,json,os
folder=Path(__file__).resolve().parents[1]
os.chdir(folder)
src=(folder/'../Judgement/source').resolve()
sys.dont_write_bytecode=True
sys.path.insert(0,str(src.parent/'tools'))
from data_objects import abilities,items,jass
sha=lambda x:hashlib.sha256(x).hexdigest()
proof={}
try:
 file=src.parent/'tools/extract.py'
 g={'__file__':str(file)}
 prefix,marker,_=file.read_text(encoding='utf8').partition("out=root/'source'")
 assert marker and 'write_bytes' not in prefix and 'write_text' not in prefix
 exec(prefix,g)
 for key in ['war3map.w3a',r'scripts\war3map.j','war3map.w3t','war3mapMisc.txt']:
  raw=g['read'](key)
  proof[key]=bool(raw) and raw==(src/Path(key).name).read_bytes()
  if key.endswith('.j'):proof['map.j']=raw.decode('latin1').replace('\r','\n').replace('\r\n','\n')==jass
 import re
 rawslk=g['read'](r'Units\AbilityData.slk')
 code=(folder/'tools/classic_units19.py').read_text('utf8')
 exec('def slk('+code.split('def slk(')[1].split('def number(')[0])
 slks=slk(rawslk)
 g['fn']('SFileCloseArchive',[g['H']],g['w'].BOOL)(g['ar'])
except Exception as e:raise RuntimeError("Cannot validate map archive") from e
finally:os.chdir(folder)
print('Archive match',proof)
assert len(proof)==5 and all(proof.values())
def thin(a):
 return {k:round(v,5) if isinstance(v,float) else v for k,v in a.items() if isinstance(v,(int,float)) or k in ('base','atar','abuf')}

proof['Units/AbilityData.slk']=len(slks)==805
a={k:thin(v) for k,v in abilities.items()}
Path('qa/results').mkdir(exist_ok=True)
Path('qa/results/audit-status25-input.json').write_text(json.dumps(dict(verified=proof,archive=sha((folder.parent/'JDay199b.w3x').read_bytes()),objects=a,slk=slks)),encoding='utf8')
