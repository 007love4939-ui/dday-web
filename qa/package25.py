from pathlib import Path
import hashlib,zipfile,os,sys,subprocess,shutil,tempfile
root=Path(__file__).resolve().parents[1]
assert root.name=='Judgement-V25'
parent=root.parent
dest=parent/(root.name+'.zip')
runtime=parent/'Judgement/windows/runtime'
def files():
 for name in ('CHOI_V25.cmd','CHOI_LAN_V25.cmd'):
  yield parent/name,name
 for f in sorted(root.rglob('*')):
  if not f.is_file():continue
  p=f.relative_to(root).as_posix()
  if p.startswith(('qa/results/','qa/measure-','runtime/','.git/','.codex/')) or any(x in f.parts for x in ('__pycache__','.cache')):continue
  if p.startswith('qa/') and (f.suffix not in ('.md','.mjs','.py') or 'audit-status24' in p):continue
  if '/' not in p and f.suffix not in ('.md','.json','.mjs','.example') and f.name not in ('.dockerignore','.gitignore','Dockerfile'):continue
  if f.name in ('accounts.json','accounts.jsonl','.env') or f.suffix in ('.log','.db','.sqlite','.pem','.key','.pfx','.tmp','.bak'):continue
  yield f,root.name+'/'+p
 for name in ('audit-status25.json','audit-status25-input.json','tests-v25.log','launch-v25.json','battle-v25.png','lan19-quick.json','play24-check.json','phone24-check.json','effects25.json','effects25-desktop.png','effects25-mobile.png'):
  p=root/'qa/results'/name
  if p.exists():yield p,root.name+'/qa/results/'+name
 for name in ('node.exe','ThirdPartyNotices.txt','LICENSE'):
  yield runtime/name,root.name+'/runtime/'+name
def build():
 if dest.exists():raise FileExistsError(dest)
 entries=list(files())
 assert len(dict(entries))==len(entries)
 with zipfile.ZipFile(dest,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=3) as z:
  for f,p in entries:z.write(f,p)
 with tempfile.TemporaryDirectory(prefix='verify-v25-',dir=root/'qa/results') as td:
  with zipfile.ZipFile(dest) as z:z.extractall(td)
  for f,p in entries:
   if f.read_bytes()!=(Path(td)/p).read_bytes():raise ValueError(p)
  for name in ('CHOI_V25.cmd','CHOI_LAN_V25.cmd'):
   subprocess.run([str(Path(td)/name),'--check'],cwd=td,check=True,timeout=30)
  d=Path(td)/root.name
  subprocess.run([str(d/'runtime/node.exe'),'--test','tests/effects25.test.mjs'],cwd=d,check=True,timeout=60)
 digest=hashlib.sha256(dest.read_bytes()).hexdigest()
 Path(str(dest)+'.sha256').write_text(digest+'  '+dest.name+'\n',encoding='ascii')
 print(len(entries),'entries verified, bytes',dest.stat().st_size,'sha256',digest)
if __name__=='__main__':build()
