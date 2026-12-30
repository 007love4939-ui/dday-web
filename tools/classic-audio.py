"""Build a local Web Audio library for V19 from supplied non-musical WAVs only.
Run with Python 3.10+ from Judgement-V19. Uses the existing map reader.
"""
import sys,os,io,json,re,hashlib,wave
from pathlib import Path
from zipfile import ZipFile
from collections import defaultdict,Counter
root=Path(__file__).resolve().parents[1]
sys.dont_write_bytecode=True
sys.path.insert(0,str(root.parent/'Judgement/tools'))
from data_objects import units,abilities,jass
from models_source import data
os.chdir(root)
out=root/'public/assets/sfx/classic'
out.mkdir(exist_ok=True,parents=True)
roster=json.loads((root.parent/'Judgement/tools/data_roster.json').read_text(encoding='utf-8-sig'))
heroes=json.loads((root/'public/data.js').read_text(encoding='utf8').split('HEROES = ')[1].split('];')[0]+']')
skills={s['id']:s for h in heroes for s in h['skills']}
types={i:t for ids,t in re.findall(r"^group\('([^']+)','([^']+)'",(root/'public/abilities.js').read_text(encoding='utf8'),re.M) for i in ids.split()}
sources=defaultdict(list)
for archive in ['War3 - Copy','War3x','Units']:
 z=ZipFile(root.parent/(archive+'.zip'))
 for path in z.namelist():
  if not path.lower().endswith('.wav'):continue
  parts=path.lower().split('/')
  if parts[0]!='units':parts=parts[1:]
  if parts[0] not in ('units','abilities','buildings') and '/'.join(parts[:2]) not in ('sound/units','sound/interface'):continue
  stem=re.sub(r'\d+$','',Path(path).stem).lower()
  if not any(Path(p).name.lower()==Path(path).name.lower() for _,p in sources[stem]):
   sources[stem].append((z,path))
sources['nuke']=[(None,'war3mapImported/Nuke2.wav')]
files={}
names={}
def use(name,count=3):
 key=name.lower()
 if key in names:return key
 matches=sorted(sources[key],key=lambda x:x[1].lower())
 if not matches:raise KeyError(name)
 names[key]=[]
 for z,member in matches[:count]:
  raw=z.read(member) if z else data(member)
  with wave.open(io.BytesIO(raw)) as w:
   duration=w.getnframes()/w.getframerate()
   assert 0.015<duration<34 and w.getsampwidth()==2 and w.getcomptype()=='NONE',(member,duration)
   assert any(w.readframes(w.getnframes())),member
  digest=hashlib.sha256(raw).hexdigest()
  filename=key+'-'+digest[:10]
  if filename in files:continue
  assert re.fullmatch('[a-z0-9_-]+',filename)
  (out/(filename+'.wav')).write_bytes(raw)
  files[filename]={'source':(Path(z.filename).name if z else 'JDay199b.w3x')+'/'+member,'sha256':digest,'duration':round(duration,4)}
  names[key].append(filename)
 return key
# One row per ability family. A second sample is an impact. f tracks flight time.
catalog={}
for line in """
fury BattleRoar
storm RainOfFireLoop RainOfFireTarget .6
root EntanglingRootsTarget
firefield FlameStrikeBirth FlameStrikeTargetWaveNonLoop 1.22
crit MetalHeavySliceFlesh
burn Feedback
armor DefendCaster
rage BerserkerTarget
wave Shockwave
mirror MirrorImage
burnMana ManaDrainTarget
haste BloodlustTarget
bash MetalHeavyBashMetal
divine DivineShield
coil DeathCoilMissileLaunch DeathCoilSpecialArt f
hammer StormBoltLaunch ThunderBoltMissileDeath f
cloak WindWalk
spikes MetalMediumChopMetal
impale ImpaleLaunch ImpaleHit .46
chain LightningBolt
knives FanOfKnivesMissileHit
breath BreathOfFire
guard FeralSpiritTarget
infernal MarkOfChaos RainOfFireTarget .58
stomp ThunderclapCaster
satellite SpiritTouch
starsphere StarfallCaster
fireling LavaSpawnMissileBirth
cyclone CycloneBirth
rest SleepBirth
nova MarkOfChaos
tuskarr FeralSpiritTarget
cleave MetalHeavyChopFlesh
terror HowlOfTerror
meteor VolcanicRockLaunch RainOfFireTarget .85
renew RejuvenationTarget
clone WandOfIllusionTarget
split PandarenUltimate
avatar Avatar
trap EnsnareTarget
leap WindWalk
speedAura BerserkerTarget
soul SoulGem
sacrifice DeathPactTargetBirth
stars StarfallCaster
portal MassTeleportTarget
swarm CarrionSwarmLaunch CarrionSwarmDamage f
burrow Burrow
raise RaiseSkeleton
jump BlinkBirth BlinkArrival .12
healingWard HealTarget
fireline BreathOfFire
wounds ImpaleHit
thorn EntanglingRootsTarget
fork LightningBolt
locust LocustSwarmLoop
radial ThunderBoltMissileDeath
command BattleRoar
rockets TinkerMissileLaunch TinkerMissileDeath f
factory FragBombs
engineering Levelupcaster
robot SpiritWalkerMorph
ambush InvisibilityTarget
link SpiritLink
darkAura UnholyFrenzyBirth
freeze FreezingBreathTarget
scout RevealMap
voodoo BigBadVoodooSpellBirth
hex PolymorphTarget
pair FeralSpiritTarget
evasion PhaseShift
net EnsnareMissile EnsnareTarget f
balance SpiritTouch
plunder ReceiveGold
burst FireBallMissileDeath
shard VolcanicRockLaunch FireBallMissileDeath f
serenity RejuvenationTarget
intervene Tranquility
oxidize AlchemistAcidBurnMissileDeath
drag EnsnareTarget
fate LightningBolt
counter MetalHeavyBashFlesh
manaBlast SpiritTouch
slowAura SlowTarget
whirl MetalHeavySliceFlesh
sagacity Tomes
fearAura HowlOfTerror
manaShield ManaShieldCaster
armorAura InnerFireBirth
chainHeal HealingWave
omni MetalHeavySliceMetal
cluster MortarImpact
immolate ImmolationTarget
venom ShadowStrikeMissile ShadowStrikeBirth f
vengeance SoulPreservation
tranquil Tranquility
ranged SpiritWalkerMorph
manaAura AbsorbMana
blizzard BlizzardLoop BlizzardTarget .55
chill FrostArrowLaunch FrostArrowHit f
siphon SiphonMana
flame SearingArrowMissileLaunch SearingArrowTarget f
light HolyBolt
phoenix PhoenixAttack
clap ThunderclapCaster
elemental WaterElementalMissile
blackarrow TheBlackArrow
roar BattleRoar
brawler MetalHeavyBashFlesh
haze StrongDrinkMissile StrongDrinkTarget f
doom DoomTarget
silence Silence
rebirth Reincarnation
wards FeralSpiritTarget
regenAura UnholyFrenzyBirth
vampire LifeDrain
horde RaiseSkeleton
decay DeathAndDecayLoop DeathAndDecayTarget .6
frostArmor FrostArmorTarget
frost FrostNovaTarget
sleep SleepBirth
quake EarthquakeLoop EarthquakeRock .32
morph SpiritWalkerMorph
trees EatTreeTarget
mine FragBombs
death DarkRitualTarget
consume DeathPactTargetBirth
wrath ThunderclapCaster
disease CrippleTarget
""".strip().splitlines():
 t,*a=line.split()
 catalog[t]=a

# Explicit substitutions for custom art. W3A and the map script take precedence.
custom={
 'A00V':['FrostBoltLaunch','FrostBoltHit','f'],
 'A02G':['WaterElementalMissile','BansheeMissileHit','f'],
 'A03A':['TrollBatriderMissile','FireBallMissileDeath','f'],
 'T00S':['NecromancerMissileLaunch','NecromancerMissileHit','f'],
 'T00O':['LightningShieldTarget'],
 'A09G':['CrushingWaveCaster','CrushingWaveTarget','f'],
 'A033':['StarfallCaster','RainOfFireTarget','.48'],
 'A003':['MonsoonRainLoop','MonsoonLightningHit','.65'],
 'A03V':['FlameStrikeBirth','FlameStrikeTargetWaveNonLoop','1.22'],
 'A00E':['Levelupcaster'],'A015':['FarseerMissileLaunch','FarseerMissile','f'],
 'A01S':['ImmolationTarget'],'A01M':['DarkSummoningLaunch','DarkSummoningTarget','f'],
 'A040':['DeathCoilMissileLaunch','DeathCoilSpecialArt','f'],
 'A049':['ManaFlareStrike'],'A093':['StarfallCaster'],
 'A07I':['RainOfFireLoop','FireBallMissileDeath','f'],
 'A09E':['MortarImpact','FragBombs','.5'],
 'A07Y':['LightningBolt']
}
for id in ['T00F','T00J','T00Z']:custom[id]=['FireBallMissileLaunch','FireBallMissileDeath','f']
nuke=re.search(r"function Trig_Nuke_Conditions.*?GetSpellAbilityId\(\)\s*==\s*'(.{4})'",jass,re.S)
assert nuke and nuke[1]=='A04H' and 'PlaySoundAtPointBJ(gg_snd_Nuke2' in jass
itemSounds={'I012':use('Nuke')}
sfx={}
routes={}
for id,d in sorted(skills.items()):
 t=types[id]
 v=abilities.get(id,{})
 field=v.get('aefs') or v.get('aefl')
 nameset=[field] if field and field.lower() in sources else custom.get(id,catalog[t])
 route='W3A' if field and field.lower() in sources else 'JASS' if nameset==['Nuke'] else 'custom' if id in custom else 'family'
 routes[id]={'name':d['name'],'route':route,'type':t}
 a=[use(nameset[0])]
 if len(nameset)>1:a.extend([use(nameset[1]),nameset[2]])
 sfx[id]=a
# Map unit sound sets override model names, including campaign heroes.
aliases=dict(nagamyrmidon='nagamyrmadon',ancientprotector='treant',beastmaster='ogrebeastmaster',watcher='herowarden',
 kelthuzadlich='kelthuzad',chaoswarlord='warlord',heropitlord='hpitlord',ancientofwind='ent',chaosgrunt='grunt',
 spiritwalker='whitetauren',sludgemonster='facelessone',shamanx='shaman',corruptedent='ent',herocryptlord='nerubiancryptlord')
fallback=dict(E00E='grom',H001='captain',E000='keeperofthegrove',Hlgr='garithos',Nfir='herofirelord',Hblm='bloodelfmage',
 E00J='maiev',Npbm='pandarenbrewmaster',N02G='herotinker',Hvwd='sylvanas',Eevi='illidan',Emfr='malfurion',
 Uear='evilarthas',Nbrn='darkranger',N025='ladyvashj',Oshd='shadowhunter',U00B='nerubiancryptlord',
 Udre='herodreadlord',Othr='thrall',Opgh='grom',E008='illidanmorphed')
voices={}
provenance={}
for h in roster:
 id=h['id']
 original=units.get(id,{}).get('usnd','').lower()
 prefix=aliases.get(original,original) if original else fallback[id]
 bank={}
 for event,options in dict(select=['what'],move=['yes','what'],attack=['yesattack','warcry','yes','what'],death=['death']).items():
  k=next((prefix+suffix for suffix in options if sources.get(prefix+suffix)),None)
  if k:bank[event]=use(k,1 if event=='death' else 3)
 if len(bank)<3:print('voice:',id,prefix,bank)
 voices[id]=bank
 provenance[id]={'usnd':original,'set':prefix}
fixed={k:use(v) for k,v in dict(bow='ArrowAttack',blade='MetalMediumSliceFlesh',hammer='MetalHeavyBashFlesh',impact='ArrowImpact',magic='SorceressMissileLaunch',
 focus='MouseOver',upgrade='Levelupcaster',fire='FireBallMissileLaunch',ice='FrostBoltHit',lightning='LightningBolt',nature='RejuvenationTarget',
 holy='HolyBolt',shadow='DeathCoilSpecialArt',streak1='MetalHeavyBashMetal',streak2='MarkOfChaos',streak3='ResurrectTarget').items()}
pack={'clips':names,'skills':sfx,'heroes':voices,'items':itemSounds,'cues':fixed}
report={'files':files,'skills':routes,'heroes':provenance,'items':itemSounds}
(root/'tools/classic-audio.json').write_text(json.dumps(report,indent=1,ensure_ascii=False)+'\n',encoding='utf8')
(root/'public/classicAudio.js').write_text('// Generated by tools/classic-audio.py. WAV data is loaded on demand.\n'+''.join('export const '+k+' = '+json.dumps(v,separators=(',',':'))+'\n' for k,v in pack.items()),encoding='utf8')
print(len(files),'WAV',sum((out/(f+'.wav')).stat().st_size for f in files),'bytes',len(voices),'heroes',len(sfx),'skills',Counter(d['route'] for d in routes.values()))
print('long clips',[(f,r['duration']) for f,r in files.items() if r['duration']>6])
