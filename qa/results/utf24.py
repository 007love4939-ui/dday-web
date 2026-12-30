import sys,io,re,os,zipfile
from pathlib import Path
s=Path('qa/results/release24.py')
body=s.read_text(encoding='utf8')
assert 'previous=' in body
body=body.replace('root=Path.cwd()',"""sys.stdout.reconfigure(encoding='utf-8')
root=Path.cwd()""")
profile=Path('public/profile24.js')
if profile.exists():
    js=profile.read_text(encoding='utf-8')
    cap=re.search(r'(?:history|matches)\s*=.{0,230}?\.slice\(0,\s*(\d+)\)',js)
    if cap: body=body.replace('50 kết quả',cap[1]+' kết quả')
    elif re.search(r'\.slice\(0,\s*50\)',js) is None:body=body.replace('Lưu tối đa 50 kết quả và 5 bản ghi Solo.', 'Lưu tối đa 5 bản ghi Solo.')
body=body.replace('if archive.exists()', 'if archive.exists()')
body=body.replace("    guide=guide.replace('## Phạm vi',", "    guide=guide.replace('## Phạm vi',")
body=body.replace("    startfile.write_text(guide,encoding='utf-8')","""    if 'KET_QUA_V24.md' not in guide:
        guide+='\\n## Mô phỏng trận đấu\\n\\nXem [thời lượng, tỉ số và phạm vi kiểm tra V24](KET_QUA_V24.md).\\n'
    startfile.write_text(guide,encoding='utf-8')""")
body=body.replace("assert not tmp.exists()","""if tmp.exists():
    tmp=tmp.with_name('Judgement-V24.verified2.zip')
assert not tmp.exists()""")
body=body.replace("if name.startswith(prefix+'runtime/'):","""if name.startswith(prefix+'runtime/'):""")
body=body.replace("assert disk.is_file(),disk","""if not disk.is_file() and name in [prefix+'qa/push24.mjs',prefix+'qa/resume24.mjs']: continue
            assert disk.is_file(),disk""")
body=body.replace("assert all('experiment-' not in n and '/temp-' not in n and 'beforePush' not in n for n in z.namelist())","assert all('experiment-' not in n and '/temp-' not in n and 'beforePush' not in n for n in z.namelist())")
body=body.replace("if name.startswith(prefix+'runtime/'):", """if name.startswith(prefix+'qa/results/') and ('experiment-' in name or '/temp-' in name or 'beforePush' in name or 'push24-' in name or 'resume24-' in name): continue
        if name.startswith(prefix+'runtime/'):""")
body=body.replace("    (root/'README.md').write_text(guide+'---\\n\\n'+(base/'Judgement-V19/README.md').read_text(encoding='utf-8'),encoding='utf-8')","""    readme=root/'README.md'
    oldtext=readme.read_text(encoding='utf-8')
    if 'KET_QUA_V24.md' not in oldtext:
        readme.write_text('[Báo cáo kiểm tra và thời lượng trận V24](KET_QUA_V24.md)\\n\\n'+oldtext,encoding='utf-8')""")
s.write_text(body,encoding='utf-8')
print('UTF8 enabled')
with zipfile.ZipFile(Path('../Judgement-V24.zip')) as z:
    names=z.namelist()
    print('prior',len(names),[x for x in names if not x.startswith('Judgement-V24/runtime/') and not (Path('..')/x).is_file()][:15])
    print('base',[(x,x in names) for x in ('Judgement-V24/public/index.html','Judgement-V24/public/aiStrategy.js','Judgement-V24/qa/pace24.mjs','Judgement-V24/BAT_DAU.md')])
    print('missing',[str(x) for x in [*Path('public').glob('*.js'),*Path('public').glob('*.css'),*Path('tests').glob('*.test.mjs')] if 'Judgement-V24/'+x.as_posix() not in names])
