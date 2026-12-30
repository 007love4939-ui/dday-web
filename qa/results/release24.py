from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED
import hashlib, subprocess, json, tempfile, os, re, sys
sys.stdout.reconfigure(encoding='utf-8')
root=Path.cwd()
base=root.parent
qa=root/'qa/results'
assert root.name=='Judgement-V24'
def sha(p):
    with p.open('rb') as f:
        digest=hashlib.sha256()
        while block:=f.read(1024*1024): digest.update(block)
    return digest.hexdigest()
def load(p):
    return json.loads(p.read_text(encoding='utf-8-sig'))
def readlog(p):
    raw=p.read_bytes()
    return raw.decode('utf-16' if raw[:2]==b'\xff\xfe' else 'utf-8-sig',errors='replace')
rows=[]
for n in range(20,25):
    folder=base/('Judgement-V'+str(n))
    check=folder/'qa/results'
    log=readlog(check/('release-24.log' if n==24 else 'test.log'))
    passed=int(re.search(r'pass (\d+)\s*$',log,re.M)[1])
    total=int(re.search(r'tests (\d+)\s*$',log,re.M)[1])
    assert passed==total and re.search(r'fail 0\s*$',log,re.M),(n,log[-320:])
    if n!=24:
        assert load(check/('launch-v'+str(n)+'.json'))['issues']==[]
        zipped=base/(folder.name+'.zip')
        assert sha(zipped)==Path(str(zipped)+'.sha256').read_text().split()[0]
        with ZipFile(zipped) as z:
            assert z.testzip()==None
            for k in ['public/aiStrategy.js','public/main.js','public/sim.js','server.mjs','public/index.html']:
                assert z.read(folder.name+'/'+k)==(folder/k).read_bytes()
    rows.append((n,passed))
    print('verified',n,passed,flush=True)
for f in ['play24-check.json','phone24-check.json','finish24.json']:
    assert load(qa/f)['issues']==[]
rooms=load(qa/'room-browser.json')
assert {r['mode'] for r in rooms if r['pass'] and all(not e for e in r['issues'])}=={'lan','online'}
assert not load(qa/'controlsMobile22.json')['errors']
assert 'Result, local rank, history and replay pass' in readlog(qa/'finish-release.log')
assert 'play24-pass' in readlog(qa/'play-release.log') and 'phone24-pass' in readlog(qa/'play-release.log')
assert readlog(qa/'rooms-release.log').count('"pass":true')==2
assert 'winner ' in readlog(qa/'duo-release.log')
metrics=[]
for players,seed in [(1,189),(2,205),(3,103),(5,124)]:
    tag=f'{players}v{players}'
    f=qa/f'pace24-{tag}-{seed}.json'
    trace=load(f)
    last=trace[-1]
    assert trace[0]['time']==0 and len(last['heroes'])==2*players
    seconds=int(last['time'])
    duration=f'{seconds//60}:{seconds%60:02d}'
    score='–'.join(map(str,last['score']))
    side=['Ánh Sáng','Bóng Tối'][last['winner']] if last['winner'] in (0,1) else 'Chưa kết thúc'
    metrics.append(f'| [{tag}](qa/results/{f.name}) | {seed} | {duration} | {score} | {side} |')
    print(metrics[-1],flush=True)
table='\n'.join(f'| V{n} | {passed}/{passed} |' for n,passed in rows)
metricstable='\n'.join(metrics)
note=f"""# Kết quả kiểm tra DDay Judgement V20–V24

Mở **CHOI_V24.cmd** để chơi bản tích hợp. Dùng **CHOI_LAN_V24.cmd** trên máy chủ để mời các máy cùng mạng. Hướng dẫn và điểm mới từng phiên bản nằm trong [BAT_DAU.md](BAT_DAU.md).

## Kiểm thử theo phiên bản

| Bản | Đạt / tổng |
| --- | ---: |
{table}

Tổng cộng {sum(p for n,p in rows)} lượt kiểm thử. Các bộ kiểm thử có phần trùng nhau do kế thừa qua từng bản. V24 có ba bài bổ sung về chia người phòng thủ, dừng công khi nhà gặp nguy hiểm và chọn trụ trước nhà chính.

## Đo nhịp trận Cổ điển ở V24

Bot Huyền thoại ở mọi vị trí, bật sương mù. Mỗi dòng là một trận độc lập. Thời lượng tính theo đồng hồ trong game, bỏ phần lẻ giây. Tỉ số ghi số mạng của Ánh Sáng rồi đến Bóng Tối. Phá nhà chính quyết định thắng thua.

| Đội hình | Mã khởi tạo | Phút và giây | Mạng | Phe thắng |
| --- | ---: | ---: | ---: | --- |
{metricstable}

Mốc thử nghiệm ban đầu là 25–45 phút cho 1v1, 30–55 cho 2v2, 35–65 cho 3v3 và 40–75 cho 5v5. Một trận mỗi cỡ đội chưa đủ để kết luận về cân bằng. V24 điều chỉnh cách bot 2v2 phân công giữ nhà và công trụ sau khi các đường mở. Trước thay đổi này, trận 2v2 mã 205 còn tiếp diễn ở phút 135 với tỉ số 46–13. Bot vẫn phải vượt qua sát thương trụ và nhà chính.

Để chạy lại trong thư mục Judgement-V24, dùng `runtime\\node.exe qa/pace24.mjs 2 205 8100` trong Command Prompt. Ba tham số lần lượt là số người mỗi đội, mã khởi tạo và giới hạn giây mô phỏng. Kết quả ghi vào qa/results. Với bản mã nguồn có thể dùng lệnh node của hệ thống.

## Phạm vi kiểm tra

- Chromium trên máy tính và khung nhìn ngang 844 × 390 đã chạy ván Solo, hồ sơ, lưu trận và tua bản xem lại. Kiểm tra riêng cảm ứng đã thử sáu kích thước. [Ảnh trận](qa/results/play24-battle.png) · [Xem lại](qa/results/phone24-replay.png) · [Lịch sử](qa/results/history24.png).
- Hai trình duyệt đã vào trận 3v3, xem điểm và kết nối lại trong phòng LAN và Online trên cùng máy chủ thử nghiệm. [Nhật ký phòng](qa/results/room-browser.json).
- Hồ sơ, điểm hạng và lịch sử nằm trong bộ nhớ trình duyệt theo địa chỉ máy chủ. Lưu tối đa 50 kết quả và 5 bản ghi Solo. Đổi máy, cổng hay trình duyệt có thể làm danh sách trống.
- Chưa đo trên điện thoại thật, nhiều thiết bị trong cùng mạng hoặc máy chủ Internet công cộng. Việc khởi tạo 78 tướng và thử dùng kỹ năng chưa xác nhận mọi hiệu ứng và trị số trùng với Warcraft III.
"""
(root/'KET_QUA_V24.md').write_text(note,encoding='utf-8')
startfile=root/'BAT_DAU.md'
guide=startfile.read_text(encoding='utf-8')
if 'KET_QUA_V24.md' not in guide:
    guide=guide.replace('## Phạm vi','## Mô phỏng trận đấu\n\nBot 2v2 biết phân công một người phòng thủ trước đợt lính nhỏ và tập trung phá trụ ở hướng tiến công. Xem [thời lượng, tỉ số và giới hạn kiểm tra](KET_QUA_V24.md).\n\n## Phạm vi')
    if 'KET_QUA_V24.md' not in guide:
        guide+='\n## Mô phỏng trận đấu\n\nXem [thời lượng, tỉ số và phạm vi kiểm tra V24](KET_QUA_V24.md).\n'
    startfile.write_text(guide,encoding='utf-8')
    readme=root/'README.md'
    oldtext=readme.read_text(encoding='utf-8')
    if 'KET_QUA_V24.md' not in oldtext:
        readme.write_text('[Báo cáo kiểm tra và thời lượng trận V24](KET_QUA_V24.md)\n\n'+oldtext,encoding='utf-8')
flight=base/'Judgement-V24.zip'
previous='133b6a5eab8e0e45147426385ebe892df7b56306759328fcb1c3a539779f7ab6'
assert sha(flight)==previous,'Unexpected prior ZIP'
tmp=base/'Judgement-V24.verified.zip'
if tmp.exists():
    tmp=tmp.with_name('Judgement-V24.verified2.zip')
assert not tmp.exists()
prefix='Judgement-V24/'
with ZipFile(flight) as old, ZipFile(tmp,'x',compression=ZIP_DEFLATED,compresslevel=2) as new:
    names=set()
    for obj in old.infolist():
        name=obj.filename
        names.add(name)
        if name.startswith(prefix+'qa/results/') and ('experiment-' in name or '/temp-' in name or 'beforePush' in name or 'push24-' in name or 'resume24-' in name): continue
        if name.startswith(prefix+'runtime/'):
            new.writestr(obj,old.read(name))
        else:
            disk=base/name
            if not disk.is_file() and name in [prefix+'qa/push24.mjs',prefix+'qa/resume24.mjs']: continue
            assert disk.is_file(),disk
            new.write(disk,name,compress_type=obj.compress_type)
    for extra in [root/'KET_QUA_V24.md',root/'tests/pressure24.test.mjs',*qa.glob('pace24-*.json')]:
        name=extra.relative_to(base).as_posix()
        if name not in names:
            new.write(extra,name)
            names.add(name)
    for f in [*root.glob('public/*.js'),*root.glob('public/*.css'),*root.glob('tests/*.test.mjs')]:
        assert f.relative_to(base).as_posix() in names,f
with ZipFile(tmp) as z:
    assert not z.testzip()
    assert all(n.startswith(prefix) or n in ('CHOI_V24.cmd','CHOI_LAN_V24.cmd') for n in z.namelist())
    assert all('experiment-' not in n and '/temp-' not in n and 'beforePush' not in n for n in z.namelist())
    assert len(z.infolist())==len(set(z.namelist()))
    for f in ['server.mjs','public/main.js','public/aiStrategy.js','public/tacticsBot20.js','KET_QUA_V24.md','tests/pressure24.test.mjs','qa/results/pace24-2v2-205.json']:
        assert z.read(prefix+f)==(root/f).read_bytes()
    with tempfile.TemporaryDirectory(prefix='final24-',dir=qa) as work:
        z.extractall(work)
        where=Path(work)/'Judgement-V24'
        for launcher in ['CHOI_V24.cmd','CHOI_LAN_V24.cmd']:
            out=subprocess.run([str(Path(work)/launcher),'--check'],cwd=work,timeout=75,capture_output=True,input=b'\n')
            assert out.returncode==0 and b'V24 HTTP OK' in out.stdout,(out.stdout,out.stderr)
            print(launcher,'extracted HTTP OK',flush=True)
        result=subprocess.run([str(where/'runtime/node.exe'),'--test','tests/pressure24.test.mjs','tests/replay24.test.mjs'] if (where/'tests/replay24.test.mjs').exists() else [str(where/'runtime/node.exe'),'--test','tests/pressure24.test.mjs'],cwd=where,timeout=180,capture_output=True)
        assert result.returncode==0,(result.stdout[-500:],result.stderr[-300:])
        print('extracted tests pass',flush=True)
checksum=sha(tmp)
assert sha(flight)==previous
os.replace(tmp,flight)
Path(str(flight)+'.sha256').write_text(checksum+'  '+flight.name+'\n',encoding='ascii')
print(flight,flight.stat().st_size,len(names),sha(flight),flush=True)
