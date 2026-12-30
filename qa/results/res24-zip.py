"""Rebuild the V24 portable archive after verifying the classic resource bar."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
from tempfile import TemporaryDirectory
from hashlib import sha256
import os,subprocess,json,sys
from PIL import Image
root=Path.cwd()
out=root.parent/'Judgement-V24.zip'
checksum=out.with_suffix('.zip.sha256')
check=root/'qa/results'
def digest(path):
    h=sha256()
    with path.open('rb') as stream:
        for block in iter(lambda:stream.read(1<<20),b''):h.update(block)
    return h.hexdigest()
assert root.name=='Judgement-V24'
previous=checksum.read_text().split()[0]
assert digest(out)==previous
assert previous=='b734b19de1438db47b49464ae5e83cb87f7c166f116e32ae156a9c28ee9dd418'
assert json.loads((check/'res24.json').read_text('utf-8'))['problems']==[]
for f in ('ResourceGold','ResourceLumber','ToolTipGoldIcon','ToolTipLumberIcon'):
    img=Image.open(root/'public/assets/icons'/(f+'.png'))
    assert img.size==(32,32) and img.getextrema()[3][1]==255
raw=Image.open(check/'res24-wallet.png').convert('RGB')
raw.resize((raw.width*3,raw.height*3),Image.Resampling.NEAREST).save(check/'res24-wallet-large.png')
add=['public/'+n for n in ('ui.js','main.js','store19.js','classicShopUI19.js','styles.css','store19.css')]
add+=['public/assets/icons/'+k+'.png' for k in ('ResourceGold','ResourceLumber','ToolTipGoldIcon','ToolTipLumberIcon')]
add+=['qa/resources24.mjs','tools/resource_icons24.py','qa/results/res24.json']
add+=['qa/results/res24-'+k+'.png' for k in ('wallet','mobile','trade','desktop','mshop')]
changed={'Judgement-V24/'+file:root/file for file in add}
with TemporaryDirectory(dir=check,prefix='resource-zip-') as tmp:
    new=Path(tmp)/out.name
    with ZipFile(out) as old,ZipFile(new,'x',compression=ZIP_DEFLATED,compresslevel=2) as z:
        for obj in old.infolist():
            if obj.filename not in changed:
                z.writestr(obj,old.read(obj.filename))
        for key,path in changed.items():
            z.write(path,key)
    with ZipFile(new) as z:
        assert len(set(z.namelist()))==len(z.namelist())
        assert z.testzip()==None
        for k,path in changed.items():assert z.read(k)==path.read_bytes()
        z.extractall(tmp)
    for launcher in ('CHOI_V24.cmd','CHOI_LAN_V24.cmd'):
        run=subprocess.run([str(Path(tmp)/launcher),'--check'],cwd=tmp,timeout=85,capture_output=True,input=b'\n')
        assert run.returncode==0 and b'V24 HTTP OK' in run.stdout,(run.stdout,run.stderr)
        print('OK',launcher)
    result=digest(new)
    assert digest(out)==previous
    os.replace(new,out)
    checksum.write_text(result+'  '+out.name+'\n',encoding='ascii')
    assert digest(out)==result
    print(out.name,out.stat().st_size,result)
