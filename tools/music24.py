"""Copy just the eight recordings used by the V24 music player from the supplied archive."""
from pathlib import Path
from zipfile import ZipFile
from hashlib import sha256

root = Path(__file__).resolve().parents[1]
target = root/'public/assets/music'
target.mkdir(parents=True, exist_ok=True)
with ZipFile(root.parent/'War3x.zip') as z:
    for name in ('War3XMainScreen','HumanX1','NightElfX1','OrcX1','UndeadX1','PursuitTheme','IllidansTheme','PH1'):
        file = target/(name+'.mp3')
        src = z.read('War3x/Sound/Music/mp3Music/'+file.name)
        if file.exists() and file.read_bytes()!=src:
            raise ValueError('Existing file differs: '+str(file))
        if not file.exists():
            file.write_bytes(src)
        assert file.read_bytes()==src
        print(file.name,len(src),sha256(src).hexdigest()[:12])
