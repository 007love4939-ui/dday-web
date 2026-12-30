"""Build V19 spell art from the supplied map and Classic archive. No downloads.
Set WAR3_MODEL to the installed war3-model 4.0.1 directory. Needs Pillow and StormLib.
"""
import sys, os, re, json, subprocess, hashlib, shutil
from collections import Counter
from pathlib import Path
from zipfile import ZipFile
root=Path(__file__).resolve().parents[1]
sys.dont_write_bytecode=True
sys.path.insert(0,str(root.parent/'Judgement/tools'))
import data_objects as tables
from models_source import data,local,decode
from PIL import Image
os.chdir(root)
pub=root/'public'
out=pub/'assets/spells'
out.mkdir(parents=True,exist_ok=True)
war=Path(os.environ['WAR3_MODEL']).resolve()
assert json.loads((war/'package.json').read_text())['version']=='4.0.1'
vendor=(war/'dist/war3-model.browser.js').read_text(encoding='utf8')
# Restrict the UMD export to this module. The licensing notice accompanies the local bundle.
vendor=vendor.split('function(exports) {',1)[1].rsplit('});',1)[0]
(pub/'vendor/war3-fx.js').write_text('// war3-model 4.0.1, MIT. See war3-fx-LICENSE.txt\nconst exports={}\n'+vendor+'\nexport default exports\n',encoding='utf8')
shutil.copyfile(war/'LICENSE',pub/'vendor/war3-fx-LICENSE.txt')
gl=war/'node_modules/gl-matrix/LICENSE.md'
if gl.exists():
 with (pub/'vendor/war3-fx-LICENSE.txt').open('a',encoding='utf8') as f:f.write('\n\ngl-matrix\n'+gl.read_text(encoding='utf8'))
class BuffTable:
 def __truediv__(self,name):return self
 def read_bytes(self):return data('war3map.w3h')
tables.source=BuffTable()
buffs=tables.objects('h')
z=ZipFile(root.parent/'WC3_Classic_Assets_1.zip')
def norm(p):return p.strip().replace('\\','/').lower().replace('.mdl','.mdx')
paths={norm(n):n for n in z.namelist()}
stems={}
for key,path in paths.items():
 if not key.endswith('.mdx'): continue
 stem=Path(key).stem
 if stem not in stems or key.startswith('abilities/spells/'): stems[stem]=path
heroes=json.loads((pub/'data.js').read_text(encoding='utf8').split('HEROES = ')[1].split('];')[0]+']')
skills={s['id']:s for hero in heroes for s in hero['skills']}
groups={}
for ids,typ,kind in re.findall(r"^group\('([^']+)','([^']+)','([^']+)'",(pub/'abilities.js').read_text(encoding='utf8'),re.M):
 for i in ids.split():groups[i]=(typ,kind)
# Missing parent art (not present in W3A) is chosen by ability, then overridden by map fields.
# c caster, m missile, t target, h hit/special, f ground effect, b buff, l lightning.
base={}
for line in """
clap cThunderclapCaster hThunderclapTarget
hammer shard mStormBoltMissile hStormBoltTarget
bash hThunderclapTarget
avatar cAvatarCaster
morph ranged robot cSpiritWalkerChange
rage haste cBerserkertarget
fury cThunderclapCaster hFeralspirittarget,RoarCaster
blizzard fBlizzardTarget
storm fRainOfFireTarget
cluster mScatterShotMissile hScatterShotTarget
rockets mTinkerRocketMissile hFragBoomSpawn
firefield fFlameStrike hFlameStrikeTarget
wounds fImpaleHitTarget
nova fMarkOfChaosTarget
frost fFrostNovaTarget
meteor fInfernalBirth
stars cStarfallCaster hStarfallTarget
manaAura cBrilliance
command cTrueshotAura
armorAura cDevotionAura
speedAura cCommandAura
thorn cThornsAura
vampire cVampiricAura
regenAura cUnholyAura
serenity cFaerieDragon_Invis
fearAura darkAura cObsidianRegenAura
slowAura cSlowcaster
disease cPlagueCloudCaster
mirror clone cMirrorImageCaster hMirrorImageDeathCaster
elemental cWaterElementalMissile hFeralspirittarget
fireling cSmallFlameSpawn
pair cFeralspiritdone hFeralspirittarget
trees cEntBirthTarget
guard tuskarr hFeralspirittarget
phoenix hPhoenix_Missile
vengeance cSpiritOfVengeanceOrbs1 hSpiritOfVengeanceBirthMissile
satellite cSpiritOfVengeanceOrbs2 hSpiritOfVengeanceBirthMissile
scout hOwl
factory hFragBoomSpawn
wards hStasisTotemTarget
horde cRaiseSkeleton
raise cAnimateDeadTarget
infernal fInfernalBirth
split cSpiritWalkerChange
flame mSearingArrowMissile
blackarrow mBlackArrowMissile
doom tDoomTarget
death mDeathCoilMissile hDeathCoilSpecialArt
oxidize tDarkRitualTarget
soul tCharmTarget hUndeadDissipate
coil mDeathCoilMissile hDeathCoilSpecialArt
chill mNagaColdArrowMissile hFrostDamage
venom burn mShadowStrikeMissile tShadowstrike
haze mBrewmasterMissile tBrewmasterTarget
manaBlast burnMana tManaBurnTarget lLightningMana
siphon cManaDrainCaster tManaDrainTarget lDrainManaLightning
root tEntanglingRootsTarget
net mEnsnareMissile tEnsnareTarget
silence fSilenceAreaBirth hSilenceTarget
freeze hCharmTarget
cyclone tCycloneTarget
sleep tSleepTarget hSleepSpecialArt
hex tPolyMorphTarget hPolyMorphDoneGround
trap hResourceEffectTarget,DisenchantSpecialArt
chain lLightning hBoltImpact
fork lLightningForked hForkedLightningTarget
wave mShockwaveMissile
impale cImpaleCaster fImpaleMissTarget hImpaleHitTarget
swarm mCarrionSwarmMissile hCarrionSwarmDamage
breath mBreathOfFireMissile tBreathOfFireTarget hBreathOfFireDamage
knives cFanOfKnivesCaster mFanOfKnivesMissile
balance cHealingWaveTarget hStarfallTarget
stomp cWarStompCaster
terror cHowlCaster tHowlTarget
wrath cResurrectcaster
sacrifice cNeutralBuildingExplosion
fate hLightningbolt,MarkOfChaosTarget
radial mStormBoltMissile hStormBoltTarget
starsphere mStarfallTarget
locust mLocustMissile
intervene cEntBirthTarget hHolyBoltSpecialArt
mine fStasisTotemTarget
immolate cImmolationTarget hImmolationDamage
decay fDeathandDecayTarget hDeathandDecayDamage
quake fEarthquakeTarget hLightningbolt
whirl cBladeStorm
fireline cCharmTarget hNeutralBuildingExplosion
leap cBlinkCaster hCleaveDamageTarget
ambush cBlinkCaster hThunderclapCaster
omni cBlinkCaster hBoltImpact mPhoenix_Missile
jump cBlinkCaster tBlinkTarget
portal cMassTeleportCaster tMassTeleportTarget
cloak cMirrorImageDeathCaster
light tHolyBoltSpecialArt
chainHeal lLightningSpirit hHealingWaveTarget
tranquil cTranquility hTranquilityTarget
renew tRejuvenationTarget
healingWard tDrumsCasterHeal
consume cDeathPactCaster
rest cRejuvenationTarget
divine cDivineShieldTarget
frostArmor cFrostArmorTarget
manaShield cManaShieldCaster
voodoo cVoodooAura
burrow cImpaleMissTarget
link tSpiritLinkTarget lLightningSpirit
roar cRoarCaster
rebirth cReincarnationTarget
evasion cFaerieDragon_Invis
crit brawler hBloodImpact
cleave hCleaveDamageTarget
spikes hThornsAuraDamage
armor cDefendCaster
engineering cSpellStealTarget
plunder cResourceEffectTarget
burst cThunderclapCaster
sagacity hManaBurnTarget
counter hThunderclapCaster
drag mEnsnareMissile
""".strip().splitlines():
 tokens=line.split()
 effects={s[0]:s[1:] for s in tokens if s[1].isupper()}
 for typ in tokens[:len(tokens)-len(effects)]:base[typ]=effects
# Additional choices by rawcode, including effect calls in the supplied map.j.
custom={
 'A003':dict(f='MonsoonRain',h='MonsoonBoltTarget'),
 'A058':dict(c='CommandAura'),'A07N':dict(m='StormBoltMissile'),
 'A033':dict(c='StarfallCaster',h='InfernalMeteor3'),
 'A09H':dict(h='StarfallTarget'),'A02S':dict(h='BreathOfFireDamage'),
 'A02Z':dict(h='StarfallTarget,ReincarnationTarget,WarStompCaster,TomeOfRetrainingCaster'),
 'A071':dict(h='EntBirthTarget,NEDeath'),'A03I':dict(h='AncestralSpiritCaster,HolyBoltSpecialArt,ResourceEffectTarget'),
 'A09G':dict(t='NagaDeath'),'A00I':dict(c='ThunderclapCaster,RoarCaster'),
 'A00T':dict(h='DeathCoilSpecialArt'),'AHca':dict(m='ColdArrowMissile'),
 'T00F':dict(m='FireBallMissile'),'T00J':dict(m='FireBallMissile'),'T00Z':dict(m='FireBallMissile'),'T00S':dict(m='FireBallMissile'),
 'A07M':dict(h='SmallFlameSpawn'),'A02Q':dict(f='InfernalBirth'),
 'A08N':dict(c='WarStompCaster'),'A084':dict(c='MirrorImageCaster'),
 'A06G':dict(f='ManaShieldCaster'),'A03F':dict(c='MirrorImageCaster'),
 'A045':dict(l='LightningSpirit'),'A03V':dict(f='FlameStrikeTarget'),
 'A00G':dict(l='LightningMana'),'A035':dict(t='MassTeleportTo'),
 'A02O':dict(t='ReplenishManaCaster'),'A07S':dict(h='HolyBoltSpecialArt')
}
def extract_art(r):
 return {k:r[k] for k in ['acat','amat','atat','asat','aeat','aaea','alig','abuf','aefs','amsp','amac'] if k in r}
models={}; registry={}; report={}; misses=set()
def register(name):
 name=name.strip()
 if not name or name=='_':return
 path=norm(name) if '/' in norm(name) else norm(stems.get(name.lower(),name))
 data0=local(path)
 if not data0 and path not in paths:
  misses.add(name)
  return
 actual=paths.get(path,path)
 label=Path(actual).stem.lower()
 if label in models and models[label]['path'].lower()!=path:label+='_'+hashlib.md5(path.encode()).hexdigest()[:6]
 if label not in models:
  models[label]={'path':actual,'source':'map' if data0 else 'classic'}
  (out/(label+'.mdx')).write_bytes(data0 or z.read(actual))
 return label
for i in sorted(skills):
 typ,kind=groups[i]
 obj=tables.abilities.get(i,{})
 arts={**base[typ],**custom.get(i,{})}
 src=extract_art(obj)
 direct=[]
 for key,slot in [('acat','c'),('amat','m'),('atat','t'),('asat','h'),('aeat','f'),('aaea','a')]:
  if key not in obj:continue
  if obj[key] and obj[key]!='_':
   arts[slot]=obj[key]
   direct.append(key)
  elif slot in arts and len(arts)>1:arts.pop(slot)
 for k in ['abuf','aefs']:
  for ref in obj.get(k,'').split(','):
   b=buffs.get(ref,{})
   for key,slot in [('ftat','b'),('feat','f'),('fmat','m'),('fsat','h')]:
    if b.get(key) and b[key]!='_':
     direct.append(ref+'.'+key)
     arts[slot]=b[key]
 rec={'type':typ,'kind':kind}
 for key,val in arts.items():
  if key=='l':
   rec[key]=val
   continue
  names=[register(it) for it in val.split(',')]
  if any(names):rec[key]=list(dict.fromkeys(filter(None,names)))
 if 'amsp' in src:rec['speed']=obj['amsp']
 if 'amac' in src:rec['arc']=obj['amac']
 registry[i]=rec
 report[i]={'name':skills[i]['name'],'base':obj.get('base',i),'map':src,'explicit':direct,'resolved':rec}
print('missing names',sorted(misses))
print('unmapped',[i for i,r in registry.items() if not set(r).intersection('cmthfabl')])
meta=json.loads(subprocess.check_output(['node',str(root/'tools/skill-art.cjs'),str(war),str(out),*models],encoding='utf8'))
textures={}
def tex(path):
 key=norm(path)
 if key in textures:return textures[key]
 raw=local(key)
 if not raw and key in paths:raw=z.read(paths[key])
 if not raw:
  print('unavailable texture',path)
  return
 id=hashlib.sha256(raw).hexdigest()[:16]
 if not (out/(id+'.png')).exists():decode(raw).save(out/(id+'.png'))
 textures[key]=id
 return id
for n,m in meta.items():
 m['tex']={p:tex(p) for p in m.pop('images') if p}
 models[n]['sequences']=m['seq']
beams={v:tex('ReplaceableTextures/Weather/'+v+'.blp') for v in sorted({r['l'] for r in registry.values() if 'l' in r})}
assets={'art':registry,'specs':meta,'beams':beams}
(pub/'spellArt.js').write_text('// Generated by tools/skill-art.py from the local map and Classic art.\n'+''.join('export const '+k+'='+json.dumps(v,separators=(',',':'))+'\n' for k,v in assets.items()),encoding='utf8')
(root/'tools/skill-art.json').write_text(json.dumps({'models':models,'spells':report,'textures':textures},indent=1,ensure_ascii=False),encoding='utf8')
print('art',len(registry),'explicit',sum(bool(x['explicit']) for x in report.values()),'models',len(models),'textures',len(set(textures.values())),'sources',Counter(x['source'] for x in models.values()))
print('sequences',[(n,m['seq']) for n,m in meta.items() if n in ['thunderclapcaster','stormboltmissile','frostnovatarget','starfalltarget','flamestrike','blizzardtarget','divineshieldtarget','infernalbirth']])
