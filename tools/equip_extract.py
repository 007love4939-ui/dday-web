"""Export V11 catalogue identities, original art, crafting and level links from the supplied JDay199b map.
Run with Python -B and Pillow. V8's map parsers are imported read-only.
"""
import sys, re, json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT.parent / "Judgement" / "tools"))
from data_objects import jass, items
import data_icons as art
from data_custom import load

art.OUTPUT = ROOT / 'public/assets/equip'
load()

def table(raw):
    rows = {}
    for line in raw.strip().splitlines():
        rawcode, image, *label = line.split()
        rows[rawcode] = ("BTN" + image, " ".join(label))
    return rows

# Standard item names/icons are not always repeated in war3map.w3t.
fallbacks = table("""
hslv HealingSalve Thuốc hồi máu
pclr LesserClarityPotion Bình hồi năng lượng
stwp ScrollOfTownPortal Cuộn dịch chuyển
hlst HealthStone Đá sinh lực
mnst ManaStone Đá năng lượng
spro ScrollOfProtection Cuộn bảo hộ
sror Scroll Cuộn gầm thét
shas ScrollOfHaste Cuộn thần tốc
wcyc Cyclone Gậy lốc xoáy
prvt Periapt Bùa sinh mệnh
rhth Periapt1 Gem of Health
pmna PendantOfMana Pendant of Mana
brac RunedBracers Runed Bracers
evtl Talisman Talisman of Evasion
rwiz SobiMask Sobi Mask
modt MaskOfDeath
I000 Berserk
ratf ClawsOfAttack Claws of Attack +15
I01G OrbOfLightning
I01O OrbOfLightning
I01N OrbOfLightning
I01K OrbOfLightning
I01V OrbOfFrost
I01W OrbOfFrost
I01U OrbOfFrost
I021 OrbOfFire
I01Z OrbOfFire
I01Y OrbOfFire
I024 OrbOfCorruption
I022 OrbOfCorruption
I025 OrbOfCorruption
clfm CloakOfFlames
I02K CloakOfFlames
I02L CloakOfFlames
I02M CloakOfFlames
""")
extras = list(fallbacks) + """
IC03 IC15 IC16 I002 I008 I009 I00T I00Y I00Z I012 I015 I016 I017 I018 I019 I01A I01B
I01F I01M I01L I02A I02E I02N I02P
""".split()
rows = {}
for key in extras:
    info = items[key]
    default, name = fallbacks.get(key, ('', ''))
    image = info.get('iico') or info.get('uico') or default
    assert art.available(image), (key, image)
    rows[key] = {
        "id": key,
        "name": info.get("unam") or name,
        "icon": art.icon(image).replace("assets/icons/", "assets/equip/"),
        "source": {"gold": info.get("igol"), "wood": info.get("ilum", 0)},
    }
    assert rows[key]["name"]
recipes, chains = {}, []
for f in jass.split('function Trig_')[1:]:
    name, _, body = f.partition(" ")
    if not body.startswith("takes "): continue
    body = body.partition("endfunction")[0]
    if not name.endswith("_Actions"): continue
    if name.startswith("Uplevel_"):
        ids = re.findall(r"'(.{4})'", body)
        assert len(ids) == 6 and ids[1] == ids[2] and ids[3] == ids[4]
        chains.append([ids[i] for i in (0,1,3,5)])
        continue
    # Each successful forge branch consumes the two components plus the token
    # then awards the resulting item. Failed branches only consume/refund a token.
    ids = re.findall(r"'(.{4})'",body)
    if len(ids) not in (5,9): continue
    for n in range(0,len(ids)-1,4):
        left, right, token, result = ids[n:n+4]
        rec = items.get(token,{})
        if '(Temp)' not in rec.get("unam",""): continue
        assert left in items and right in items and result in items
        recipes[result] = {"parts":[left,right],"token":token,"gold":rec["igol"],"wood":rec["ilum"]}
assert len(recipes)==13 and len(chains)==6, (recipes,chains)
art.save()
def write(name, data):
    return f'export const {name} = '+json.dumps(data, ensure_ascii=False, indent=1)+'\n'
(ROOT / "public/equipCatalog.js").write_text(
    "// Generated from JDay199b by tools/equip_extract.py\n" +
    write("newGear", rows) + write("forge",recipes) + write("chains",chains),
    encoding="utf-8"
)
print(len(rows),'extra items',len(recipes),'combinations',len(chains),'upgrade paths')
