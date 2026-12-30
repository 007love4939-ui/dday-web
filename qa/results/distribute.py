from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED,ZIP_STORED
from hashlib import sha256
import sys, os, json, subprocess, tempfile, re
base=Path.cwd().parent
runtime=base/'Judgement/windows/runtime'
assert (runtime/'node.exe').is_file()
for number in map(int,sys.argv[1:]):
    version=f'V{number}'
    root=base/f'Judgement-{version}'
    folder=root.name
    qa=root/'qa/results'
    archive=base/(folder+'.zip')
    tmp=base/(folder+'.work.zip')
    launched=base/('CHOI_'+version+'.cmd')
    def files():
        for item in (launched,base/('CHOI_LAN_'+version+'.cmd')):
            yield item,item.name
        for item in sorted(runtime.iterdir()):
            if item.name in ['LICENSE','ThirdPartyNotices.txt','node.exe']:
                yield item,folder+'/runtime/'+item.name
        for item in sorted(root.rglob('*')):
            if not item.is_file() or item.is_symlink(): continue
            rel=item.relative_to(root)
            if '.git' in rel.parts or '__pycache__' in rel.parts or '.env' in rel.parts:continue
            if item.is_relative_to(qa):
                if item.suffix in ['.log','.py','.mjs','.js'] or item.suffix=='' or 'failure' in item.name or 'review' in item.name:continue
                if item.suffix=='.png' and not item.name.startswith(('battle-v','phone24','play24','history24','v21-shop','v22-guide','online-rejoined','lan-rejoined')):continue
            yield item,folder+'/'+rel.as_posix()
    entries=list(files())
    assert len({s for f,s in entries})==len(entries)
    with ZipFile(tmp,'w',compression=ZIP_DEFLATED,compresslevel=2) as z:
        for item,arc in entries:
            method=ZIP_STORED if item.suffix.lower() in ('.png','.jpg','.ogg','.webp','.mp3','.gz','.zip','.jpeg') else ZIP_DEFLATED
            z.write(item,arc,compress_type=method)
    with ZipFile(tmp) as z:
        error=z.testzip()
        assert error is None,error
        assert folder+'/runtime/node.exe' in z.namelist()
        assert folder+'/public/assets/menu.jpg' in z.namelist()
        assert folder+'/public/main.js' in z.namelist()
        assert folder+'/node_modules/ws/package.json' in z.namelist()
        assert z.read(folder+'/public/main.js')==(root/'public/main.js').read_bytes()
        if number==24:
            with tempfile.TemporaryDirectory(prefix='verify24-',dir=base/'Judgement-V24/qa/results') as work:
                z.extractall(work)
                for start in ['CHOI_V24.cmd','CHOI_LAN_V24.cmd']:
                    done=subprocess.run([str(Path(work)/start),'--check'],cwd=work,check=True,capture_output=True,timeout=80)
                    assert b'V24 HTTP OK' in done.stdout
                    print('extracted',start,'HTTP OK',flush=True)
    if archive.exists(): raise FileExistsError(archive)
    tmp.rename(archive)
    checksum=sha256(archive.read_bytes()).hexdigest()
    (base/(folder+'.zip.sha256')).write_text(checksum+'  '+archive.name+'\n',encoding='ascii')
    print(version,archive.stat().st_size,len(entries),checksum,flush=True)
