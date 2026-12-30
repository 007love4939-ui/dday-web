from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
from tempfile import TemporaryDirectory
from hashlib import sha256
import os,subprocess,json
root=Path.cwd()
assert root.name=='Judgement-V24'
out=root.parent/'Judgement-V24.zip'
checksum=out.with_suffix('.zip.sha256')
check=root/'qa/results'
def digest(path):
    h=sha256()
    with path.open('rb') as stream:
        for block in iter(lambda:stream.read(1<<20),b''):h.update(block)
    return h.hexdigest()
previous=checksum.read_text().split()[0]
assert digest(out)==previous
assert previous=='1cb3f1ec819cf2356122840b012555791889bada8d88bddcff87d7f0bb7b5561'
report=json.loads((check/'music24-check.json').read_text('utf-8'))
assert not report['errors']
assert len(set(d['name'] for d in report['playback']))==8
assert len(report['media'])==8
add=['public/'+n for n in ('ui.js','main.js','sfx.js','index.html','music24.css','music24.js')]
add+=['public/assets/music/'+name+'.mp3' for name in ('War3XMainScreen','HumanX1','NightElfX1','OrcX1','UndeadX1','PursuitTheme','IllidansTheme','PH1')]
add+=['server.mjs','NHAC_V24.md','BAT_DAU.md','qa/music24.mjs','tests/music24.test.mjs','tools/music24.py','qa/results/music24-check.json']
add+=['qa/results/music24-'+k+'.png' for k in ('mix','mobile','pause','home')]
changed={'Judgement-V24/'+file:root/file for file in add}
with TemporaryDirectory(dir=check,prefix='music-release-') as tmp:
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
    dist=Path(tmp)/root.name
    for launcher in ('CHOI_V24.cmd','CHOI_LAN_V24.cmd'):
        run=subprocess.run([str(Path(tmp)/launcher),'--check'],cwd=tmp,timeout=85,capture_output=True,input=b'\n')
        assert run.returncode==0 and b'V24 HTTP OK' in run.stdout,(run.stdout,run.stderr)
        print('OK',launcher)
    test=subprocess.run(['node','--test','tests/music24.test.mjs'],cwd=dist,timeout=50,capture_output=True)
    assert test.returncode==0,(test.stdout,test.stderr)
    print('Release music tests OK')
    with ZipFile(root.parent/'War3x.zip') as src:
        for name in add:
            if name.endswith('.mp3'):
                assert (dist/name).read_bytes()==src.read('War3x/Sound/Music/mp3Music/'+Path(name).name)
    print('8/8 exact source recordings verified')
    result=digest(new)
    assert digest(out)==previous
    tmpcheck=Path(tmp)/checksum.name
    tmpcheck.write_text(result+'  '+out.name+'\n',encoding='ascii')
    os.replace(new,out)
    os.replace(tmpcheck,checksum)
    assert digest(out)==result
    print(out.name,out.stat().st_size,result)
