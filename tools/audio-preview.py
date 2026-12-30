"""Make a short listening sample from the same dry voice and spell files as V19."""
from pathlib import Path
import json, wave, sys
from array import array
root=Path(__file__).resolve().parents[1]
audio=root/'public/assets/sfx/classic'
index=json.loads((root/'tools/classic-audio.json').read_text(encoding='utf8'))['files']
rate=22050
timeline=array('h',[0])*(rate*13)
def place(at,key,level):
    name=next(f for f in index if f.startswith(key+'-'))
    with wave.open(str(audio/(name+'.wav')),'rb') as src:
        assert src.getnchannels()==1 and src.getsampwidth()==2
        raw=array('h',src.readframes(src.getnframes()))
        speed=src.getframerate()/rate
    if sys.byteorder!='little':raw.byteswap()
    pos=round(at*rate)
    for i in range(min(int(len(raw)/speed),len(timeline)-pos)):
        timeline[pos+i]=max(-32767,min(32767,timeline[pos+i]+round(raw[int(i*speed)]*level)))
    print(at,name)
place(.06,'muradinwhat',.85)
place(1.37,'muradinyes',.86)
place(2.95,'stormboltlaunch',.67)
place(3.5,'thunderboltmissiledeath',.65)
place(5.94,'thunderclapcaster',.79)
place(9.5,'frostnovatarget',.78)
assert max(abs(v) for v in timeline)>5000
if sys.byteorder!='little':timeline.byteswap()
target=root/'qa/results/Nghe-thu-V19.wav'
target.parent.mkdir(parents=True,exist_ok=True)
with wave.open(str(target),'wb') as dst:
    dst.setparams((1,2,rate,0,'NONE',''))
    dst.writeframes(timeline.tobytes())
with wave.open(str(target),'rb') as src:
    assert src.getnframes()==rate*13
print('Preview OK',target.name,target.stat().st_size)
