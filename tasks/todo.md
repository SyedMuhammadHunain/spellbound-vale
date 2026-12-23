# Kaam: Bari dunya aur anime andaz

## Phase 1: Pehle khatre wali cheezein
- [x] **1. Downloads ki jaanch.** Teen CC0 cheezein: license, size aur shakal. Sirf zaroori files `public/nature/` mein, 15 MB tak. Theek na niklein to ruk kar poochunga. Check: har file ke saath license, tasveerein.
- [x] **2. 1 km ki zameen.** Chhe jagahein, pahariyan 40 m tak, jheelon ke gaddhe, kinare par pahar. Har dafa wohi dunya. Physics ki zameen sirf player aur hilte tukron ke aas paas. Check: paar karna 80-100 s, kahin se neeche na gire, nayi zameen aane par 8 ms se kam ka jhatka. Files: `ground.js`, `physics.js`, `player.js`, `world.js`, tests. Pehle: koi nahi
- [x] **3. 2,500 darakht, 1,500 patthar.** Door wale halke "soye hue"; jagah ke hisab se kahin ghane, kahin kam. Player un se takraye. Check: pani ya ghar mein kuch na uge, jungle mein ~60 FPS. Files: `forest.js` (naya), `buildings.js`, `world.js`, `physics.js`, tests. Pehle: 2
- [x] **4. Sab kate, jale, toote.** Jadoo lagte hi soya darakht ya patthar asli tukron mein badle, bina hile; theek ho kar wapas so jaye; toota hua wapas aane par bhi toota mile. Check: chhe jadoo start se 400 m door, darakht aur patthar dono par. Files: `forest.js`, `debris.js`, `spells.js`, `slash.js`, tests. Pehle: 3

- [ ] **Checkpoint A:** dunya abhi sada dikhegi. Aap bhaag kar dekhen: size aur jagahein theek hain? 60 FPS na mile to yahin ruk kar bataunga.

## Phase 2: Anime andaz
- [x] **5. Do rang ki roshni.** Zameen, imaratein, larki, haath: saaf roshan aur neela saaya, moti lakeer nahi. Check: pehle aur baad ke screenshots. Files: `paint.js` (naya), `world.js`, `debris.js`, `girl.js`, `hand-skin.js`; phir alag commit mein `girl-clothes.js`, `hand-model.js`. Pehle: 4
- [x] **6. Naram ghaas.** Player ke saath chale, hawa ki lehrein, ghutnon tak, kinara nazar na aaye. Kate, jale, wapas uge, aur yaad rahe. Check: tests, FPS, bhaagte hue screenshots. Files: `plants.js` (naya), `world.js`, tests. Pehle: 5
- [x] **7. Phool, jhaariyan, fern.** Kam se kam 5 qisam ke phool bare jhundon mein; har jagah ke apne paude. Files: `plants.js`, `world.js`, tests. Pehle: 1, 6
- [x] **8. Darakhton ke patte aur pattharon ki shakal.** 4 qisam ke darakht, painting jaise ghane patte. Qareeb aur door ka farq nazar na aaye. Files: `forest.js`, `buildings.js`, `debris.js`, tests. Pehle: 1, 4, 5

- [ ] **Checkpoint B:** aap dekhen: ghaas, phool aur darakht anime jaise lagte hain?

## Phase 3: Aasman, pani, pakka karna
- [x] **9. Aasman, badal, sooraj, dhund.** Pahari se 500 m door tak nazar aaye. Files: `sky.js` (naya), `world.js`. Pehle: 5
- [x] **10. Jheelein.** Kinare par firozi, beech mein neela, chamak, sarkande. Tairna aur chheente pehle jaise. Files: `water.js` (naya), `world.js`, `plants.js`, tests. Pehle: 7
- [x] **11. Aakhri checks aur docs.** Har jagah FPS camera ke saath, aag aur girte tower mein 45+, shuru hona 6 s mein, bahar se koi file na aaye, `SPEC.md` update. Pehle: sab

- [ ] **Raftaar dobara:** girte tower mein 28-61 FPS mila (hadd 45), jab doosre programs bhi chal rahe thay. Baqi sab band kar ke dobara naapna hai.
- [ ] **Checkpoint C:** aap khelen: dunya vast aur khoobsurat lagti hai?

## Pichhle hisson se: aap ke khel kar dekhne wale
- [ ] **View:** `V` daba kar dono view mein khelen. Camera ki doori aur haath theek hain?
- [ ] **Girna:** larki ko dhamake se girayen. Girna asli lagta hai? Kapre theek hain?
- [ ] **Slash ka test:** webcam se 10 slash, kam se kam 8 pehchane jayen; baqi 5 ishare bhi.
- [ ] **Slash ka andaz:** waqt, rang aur circle ka size video jaisa?
- [ ] **Physics:** girne ki raftaar theek hai? Ghar ka bacha hua kona rahe ya gire?
