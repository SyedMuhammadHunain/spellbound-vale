# Plan: Bari dunya aur anime andaz (V2, hissa 4)

Source spec: SPEC-open-world.md
Status: manzoor (2026-12-23). Progress `tasks/todo.md` mein hai. Hissa 3 ka plan git history mein hai.

**Tarteeb:** cheezein check → bari zameen → hazaron darakht → unhein torna → anime roshni → ghaas → phool → patte → aasman → pani → docs

## Phase 1: Pehle khatre wali cheezein
- **1. Downloads ki jaanch.** Teen CC0 cheezein: license, size aur shakal. Sirf zaroori files `public/nature/` mein, 15 MB tak. Theek na niklein to ruk kar poochunga. Check: har file ke saath license, tasveerein.
- **2. 1 km ki zameen.** Chhe jagahein, pahariyan 40 m tak, jheelon ke gaddhe, kinare par pahar. Har dafa wohi dunya. Physics ki zameen sirf player aur hilte tukron ke aas paas. Check: paar karna 80-100 s, kahin se neeche na gire, nayi zameen aane par 8 ms se kam ka jhatka. Files: `ground.js`, `physics.js`, `player.js`, `world.js`, tests. Pehle: koi nahi
- **3. 2,500 darakht, 1,500 patthar.** Door wale halke "soye hue"; jagah ke hisab se kahin ghane, kahin kam. Player un se takraye. Check: pani ya ghar mein kuch na uge, jungle mein ~60 FPS. Files: `forest.js` (naya), `buildings.js`, `world.js`, `physics.js`, tests. Pehle: 2
- **4. Sab kate, jale, toote.** Jadoo lagte hi soya darakht ya patthar asli tukron mein badle, bina hile; theek ho kar wapas so jaye; toota hua wapas aane par bhi toota mile. Check: chhe jadoo start se 400 m door, darakht aur patthar dono par. Files: `forest.js`, `debris.js`, `spells.js`, `slash.js`, tests. Pehle: 3

**Checkpoint A:** dunya abhi sada dikhegi. Aap bhaag kar dekhen: size aur jagahein theek hain? 60 FPS na mile to yahin ruk kar bataunga.

## Phase 2: Anime andaz
- **5. Do rang ki roshni.** Zameen, imaratein, larki, haath: saaf roshan aur neela saaya, moti lakeer nahi. Check: pehle aur baad ke screenshots. Files: `paint.js` (naya), `world.js`, `debris.js`, `girl.js`, `hand-skin.js`; phir alag commit mein `girl-clothes.js`, `hand-model.js`. Pehle: 4
- **6. Naram ghaas.** Player ke saath chale, hawa ki lehrein, ghutnon tak, kinara nazar na aaye. Kate, jale, wapas uge, aur yaad rahe. Check: tests, FPS, bhaagte hue screenshots. Files: `plants.js` (naya), `world.js`, tests. Pehle: 5
- **7. Phool, jhaariyan, fern.** Kam se kam 5 qisam ke phool bare jhundon mein; har jagah ke apne paude. Files: `plants.js`, `world.js`, tests. Pehle: 1, 6
- **8. Darakhton ke patte aur pattharon ki shakal.** 4 qisam ke darakht, painting jaise ghane patte. Qareeb aur door ka farq nazar na aaye. Files: `forest.js`, `buildings.js`, `debris.js`, tests. Pehle: 1, 4, 5

**Checkpoint B:** aap dekhen: ghaas, phool aur darakht anime jaise lagte hain?

## Phase 3: Aasman, pani, pakka karna
- **9. Aasman, badal, sooraj, dhund.** Pahari se 500 m door tak nazar aaye. Files: `sky.js` (naya), `world.js`. Pehle: 5
- **10. Jheelein.** Kinare par firozi, beech mein neela, chamak, sarkande. Tairna aur chheente pehle jaise. Files: `water.js` (naya), `world.js`, `plants.js`, tests. Pehle: 7
- **11. Aakhri checks aur docs.** Har jagah FPS camera ke saath, aag aur girte tower mein 45+, shuru hona 6 s mein, bahar se koi file na aaye, `SPEC.md` update. Pehle: sab

**Checkpoint C:** aap khelen: dunya vast aur khoobsurat lagti hai?

Har kaam mein: pehle test, phir code, saare tests aur build, alag commit. Purani jagahon wale tests nayi jagah par jayenge, dheele nahi honge. Push nahi.

## Khatre
- **Raftaar sab se bara khatra hai.** Kam pare to pehle ghaas kam, phir door ke darakht. Dunya 1 km se chhoti karni pari to pehle poochunga.
- **Tukron ki hadd:** abhi ek waqt mein ~2,700 tukre bante hain. Bohat zyada tootne par purane, door ke tukre sada shakal mein jayenge, magar toote hi rahenge.
