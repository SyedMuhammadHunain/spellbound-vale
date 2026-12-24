# Plan: Pani aur khet (V2, hissa 14)

Source spec: `SPEC-water-fields.md`.

**Tarteeb:** lehrein → nehr aur pul → pani ke jawab → khet → farm aur kunwein → aakhri checks. Do bare khatre (lehrein jo physics aur tasveer mein aik hon, aur hazaron paudhon ki raftaar) apne apne phase mein sab se pehle.

## Phase 1: Lehrein aur nehr
- [ ] **1. Asli lehrein.** Aik hi formula se pani ki oonchai, physics aur tasveer dono ke liye; jheel ke beech mein oonchi, kinare par choti; hawa aur barish mein 25 cm tak; talab sirf halka hilte hain. Check: kashti aur lakri usi lehr par jo nazar aati hai; raftaar purani ke saath naapi. Files: `waves.js` (nayi), `ground.js`, `water.js`, `physics.js`, tests. Pehle: koi nahi
- [ ] **2. Nehr behti hai.** Taqreeban 170 m, jheel se jheel tak, do chote qadam; raaste ke darakht aur pathar hatein. Check: sirf neeche jati hai, kisi gaon ko nahi chhooti, seb shuru se aakhir tak behta hai. Files: `river.js`, `river-view.js`, `ground.js`, `land.js`, tests. Pehle: 1
- [ ] **3. Pathar ke kinare aur do pul.** Kai wale kinare, do jagah seerhiyan, sarkande; pathar ka mehrab wala pul aur lakri ka pul. Check: wo upar se chalti aur neeche se guzarti hai; pul kat-te, jalte (lakri) aur theek hote hain. Files: `canal.js` (nayi), `building-parts.js`, `buildings.js`, `sleepers.js`, tests. Pehle: 2

**Checkpoint A:** din, raat, barish aur barf ki tasveerein; pul par raftaar. Kaam nahi rukega.

## Phase 2: Pani jawab deta hai
- [ ] **4. Bahao aur rang.** Bahao larki ko 0.7 m/s tak dhakele, gir jaye to le jaye; saaf darjon mein rang, aasman ki roshni, kinare par safed lakeer aur geeli ret. Check: wo hamesha bahao ke khilaf chal sake. Files: `player.js`, `physics.js`, `water.js`, `river-view.js`, tests. Pehle: 2
- [ ] **5. Us ke peeche lehr.** Chalne par V lehr aur chheente, neeche urne par phuwar ki lakeer. Files: `waves.js`, `water.js`, `main.js`, tests. Pehle: 1
- [ ] **6. Jadoo aur pani.** Dhamake ki gol lehr jo cheezein uthaye aur kamzor ho; hawa se phuwar, bijli ki shaakhein, slash ki lakeer. Check: jadoo ka asar, pahunch aur waqt wahi. Files: `waves.js`, `spells.js`, `effects.js`, tests. Pehle: 5
- [ ] **7. Pani ke upar.** Kamal ke phool jo raat ko band hon aur us se hatein, do kashtiyan, pattay jo konon mein jama hon. Files: `lilies.js` (nayi), `falling-leaves.js`, `canal.js`, tests. Pehle: 3, 5

**Checkpoint B:** har jadoo pani par, dono view, raftaar. Kaam nahi rukega.

## Phase 3: Khet
- [ ] **8. Crops Pack.** Pehle license (CC0) aur size (13.4 MB) dobara dekhna, phir project se bahar download; andar ki list, game ki roshni mein tasveer, kaam ke paudhe halke kar ke aik file mein; jo na mile wo code se. Check: 1 MB tak izafa, license file. Files: `crops.bin` (nayi), `LICENSE.txt`, `index.html`, tests. Pehle: koi nahi
- [ ] **9. 10 se 12 khet.** Seedhi qataarein, kam se kam 10 qisam, do teen umrein; hawa ki lehr, larki ke guzarne par jhukna; paas poore, door sada. Check: pani, raaste ya deewar mein koi paudha nahi; khet ke beech 45+ FPS. Files: `fields.js`, `crops.js` (nayi), `land.js`, `meadow.js`, tests. Pehle: 2, 8
- [ ] **10. Katna, jalna, ugna.** Slash saaf qataar kaate; sookhi gandum aur makai jale, hari sirf kali ho; aag raaste, pani aur barish par ruke; heal se chote se bare. Check: heal ke baad har paudha wapas. Files: `crops.js`, `fields.js`, `spells.js`, tests. Pehle: 9
- [ ] **11. Urti sabziyan.** Hawa aur dhamake se nikalti, lurhakti, phat-ti aur nehr mein behti hain; ginti ki hadd. Files: `vegetables.js` (nayi), `physics.js`, `spells.js`, tests. Pehle: 10
- [ ] **12. Kheton ki zindagi.** Kachay raaste, baarein, phal ke darakht, do scarecrow, titliyan, tote; barish mein naliyon mein pani, barf mein safed qataarein. Files: `fields.js`, `things.js`, `butterflies.js` (nayi), `parrots.js`, tests. Pehle: 9

**Checkpoint C:** jalta khet aur paanch dhamake, 35+ FPS. Kaam nahi rukega.

## Phase 4: Farm aur aakhir
- [ ] **13. Farm aur teen kunwein.** Farm ghar, barn, shed, lakri aur sheeshe ka greenhouse, sabzi ki tokriyan, raasta; do nayi qisam ke kunwein, paas jane par balti bhar kar aaye, dhamake par pani uchhle. Check: sab tootta aur theek hota hai. Files: `villages.js`, `buildings.js`, `things.js`, `paths.js`, tests. Pehle: 9
- [ ] **14. Raftaar aur docs.** 1080p, camera ke saath, dono view: pul, khet, jheel, bagh aur jungle 45+; build sirf localhost se baat kare; `SPEC.md` aur naqsha update. Pehle: sab

**Checkpoint D:** aap khelen: pani zinda aur khoobsurat hai? Khet bare lagte hain? Pul par khare ho kar hawa ka jadoo kaisa lagta hai?

Har kaam mein: pehle test, phir code, saare 596 purane tests aur build, tasveer, alag commit. Push nahi.

## Khatre
- **Raftaar:** third person mein jungle 55 FPS par hai. Hadd toote to pehle door ke paudhe aur door ka pani sada karunga; 45 se neeche jana pare to aap se poochunga.
- **Pack:** page par sirf salad patta aur kaddu ke naam milte hain, aur format FBX, OBJ, Blend hai. Style na mile to rang badlunga ya code se banaunga.
- **Nehr ki zameen:** do jheelon ke beech, maghrib ki taraf, gehra garha hai, is liye nehr us ke mashriq se guzregi. Jheelein, gaon aur purane raaste apni jagah rahenge.
- **Kabhi-kabhar girne wale tests** (tote, bikharte tukre) is hisse se pehle ke hain. Girein to dobara chala kar alag se bataunga, chhupaunga nahi.
