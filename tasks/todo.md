# Kaam: Pani aur khet (V2, hissa 14)

Source spec: `SPEC-water-fields.md`.

**Tarteeb:** lehrein → nehr aur pul → pani ke jawab → khet → farm aur kunwein → aakhri checks. Do bare khatre (lehrein jo physics aur tasveer mein aik hon, aur hazaron paudhon ki raftaar) apne apne phase mein sab se pehle.

## Phase 1: Lehrein aur nehr
- [x] **1. Asli lehrein.** Aik hi formula se pani ki oonchai, physics aur tasveer dono ke liye; jheel ke beech mein oonchi, kinare par choti; hawa aur barish mein 25 cm tak; talab sirf halka hilte hain. Check: kashti aur lakri usi lehr par jo nazar aati hai; raftaar purani ke saath naapi. Files: `waves.js` (nayi), `ground.js`, `water.js`, `physics.js`, tests. Pehle: koi nahi
- [x] **2. Nehr behti hai.** Taqreeban 170 m, jheel se jheel tak, do chote qadam; raaste ke darakht aur pathar hatein. Check: sirf neeche jati hai, kisi gaon ko nahi chhooti, seb shuru se aakhir tak behta hai. Files: `river.js`, `river-view.js`, `ground.js`, `land.js`, tests. Pehle: 1
- [x] **3. Pathar ke kinare aur do pul.** Kai wale kinare, do jagah seerhiyan, sarkande; pathar ka mehrab wala pul aur lakri ka pul. Check: wo upar se chalti aur neeche se guzarti hai; pul kat-te, jalte (lakri) aur theek hote hain. Files: `canal.js` (nayi), `building-parts.js`, `buildings.js`, `sleepers.js`, tests. Pehle: 2

- [x] **Checkpoint A:** din, raat, barish aur barf ki tasveerein; pul par raftaar. Kaam nahi rukega.

## Phase 2: Pani jawab deta hai
- [x] **4. Bahao aur rang.** Bahao larki ko 0.7 m/s tak dhakele, gir jaye to le jaye; saaf darjon mein rang, aasman ki roshni, kinare par safed lakeer aur geeli ret. Check: wo hamesha bahao ke khilaf chal sake. Files: `player.js`, `physics.js`, `water.js`, `river-view.js`, tests. Pehle: 2
- [x] **5. Us ke peeche lehr.** Chalne par V lehr aur chheente, neeche urne par phuwar ki lakeer. Files: `waves.js`, `water.js`, `main.js`, tests. Pehle: 1
- [x] **6. Jadoo aur pani.** Dhamake ki gol lehr jo cheezein uthaye aur kamzor ho; hawa se phuwar, bijli ki shaakhein, slash ki lakeer. Check: jadoo ka asar, pahunch aur waqt wahi. Files: `waves.js`, `spells.js`, `effects.js`, tests. Pehle: 5
- [x] **7. Pani ke upar.** Kamal ke phool jo raat ko band hon aur us se hatein, do kashtiyan, pattay jo konon mein jama hon. Files: `lilies.js` (nayi), `falling-leaves.js`, `canal.js`, tests. Pehle: 3, 5

- [x] **Checkpoint B:** har jadoo pani par, dono view, raftaar. Kaam nahi rukega.

## Phase 3: Khet
- [x] **8. Crops Pack.** Pehle license (CC0) aur size (13.4 MB) dobara dekhna, phir project se bahar download; andar ki list, game ki roshni mein tasveer, kaam ke paudhe halke kar ke aik file mein; jo na mile wo code se. Check: 1 MB tak izafa, license file. Files: `crops.bin` (nayi), `LICENSE.txt`, `index.html`, tests. Pehle: koi nahi
- [x] **9. 10 se 12 khet.** Seedhi qataarein, kam se kam 10 qisam, do teen umrein; hawa ki lehr, larki ke guzarne par jhukna; paas poore, door sada. Check: pani, raaste ya deewar mein koi paudha nahi; khet ke beech 45+ FPS. Files: `fields.js`, `crops.js` (nayi), `land.js`, `meadow.js`, tests. Pehle: 2, 8
- [x] **10. Katna, jalna, ugna.** Slash saaf qataar kaate; sookhi gandum aur makai jale, hari sirf kali ho; aag raaste, pani aur barish par ruke; heal se chote se bare. Check: heal ke baad har paudha wapas. Files: `crops.js`, `fields.js`, `spells.js`, tests. Pehle: 9
- [x] **11. Urti sabziyan.** Hawa aur dhamake se nikalti, lurhakti, phat-ti aur nehr mein behti hain; ginti ki hadd. Files: `vegetables.js` (nayi), `physics.js`, `spells.js`, tests. Pehle: 10
- [x] **12. Kheton ki zindagi.** Kachay raaste, baarein, phal ke darakht, do scarecrow, titliyan, tote; barish mein naliyon mein pani, barf mein safed qataarein. Files: `fields.js`, `things.js`, `butterflies.js` (nayi), `parrots.js`, tests. Pehle: 9

- [x] **Checkpoint C:** jalta khet aur paanch dhamake, 35+ FPS. Kaam nahi rukega.

## Phase 4: Farm aur aakhir
- [x] **13. Farm aur teen kunwein.** Farm ghar, barn, shed, lakri aur sheeshe ka greenhouse, sabzi ki tokriyan, raasta; do nayi qisam ke kunwein, paas jane par balti bhar kar aaye, dhamake par pani uchhle. Check: sab tootta aur theek hota hai. Files: `villages.js`, `buildings.js`, `things.js`, `paths.js`, tests. Pehle: 9
- [x] **14. Raftaar aur docs.** 1080p, camera ke saath, dono view: pul, khet, jheel, bagh aur jungle 45+; build sirf localhost se baat kare; `SPEC.md` aur naqsha update. Pehle: sab

- [ ] **Checkpoint D:** aap khelen: pani zinda aur khoobsurat hai? Khet bare lagte hain? Pul par khare ho kar hawa ka jadoo kaisa lagta hai?

Har kaam mein: pehle test, phir code, saare 596 purane tests aur build, tasveer, alag commit. Push nahi.

## Pichhle hisson se: aap ke khel kar dekhne wale
- [ ] **Sheher aur zinda ghar:** aap khelen: sheher dilkash hai? Ghar aise lagte hain jaise koi rehta ho?
- [ ] **Toofan aur dhund:** aap khelen (`G`): toofan mazedar hai? Dhund khoobsurat hai?
- [ ] **Naye jadoo:** aap khelen (`7`, `8`, `9`): mazedar aur anime jaise hain?
- [ ] **Naye ishare webcam se:** baraf aur black hole, dono 10 dafa, kam se kam 8 pehchane jayen.
- [ ] **Zinda larki:** aap khelen: kapre theek hain? Chari aur slash asli webcam se aaram se chalte hain? Larki zinda lagti hai?
- [ ] **Pahar aur abshar:** aap khelen: kya pahar zinda lagte hain? Abshar khoobsurat hai? Choti tak chalna mazedar hai?
- [ ] **Zinda qudrat:** aap khelen: kya dunya zinda lagti hai? Tote khoobsurat hain? Barf aur barish ki raftaar theek hai?
- [ ] **Anime polish:** aap khelen: kya ab sari dunya anime jaisi lagti hai?
- [ ] **Waqt aur mausam:** aap khelen: har waqt aur mausam khoobsurat aur anime jaisa hai? Raat mein khelna aasan hai?
- [ ] **UI:** aap khelen: screen video jaisi lagti hai? Slash sirf shuru ke page se samajh aata hai? Webcam se haath ka nishan theek chalta hai?
- [ ] **Jadoo:** aap khelen: jadoo tez, nokila aur anime jaisa lagta hai?
- [ ] **Gaon:** aap khelen: gaon khoobsurat hain? Todne mein maza hai?
- [ ] **Urna:** aap khelen: urna maza deta hai? Chehra khoobsurat hai? Webcam ke haath se urte hue jadoo bhi.
- [ ] **Dunya A:** dunya abhi sada dikhegi. Aap bhaag kar dekhen: size aur jagahein theek hain? 60 FPS na mile to yahin ruk kar bataunga.
- [ ] **Dunya B:** aap dekhen: ghaas, phool aur darakht anime jaise lagte hain?
- [ ] **Raftaar dobara:** girte tower mein 28-61 FPS mila (hadd 45), jab doosre programs bhi chal rahe thay. Baqi sab band kar ke dobara naapna hai.
- [ ] **Dunya C:** aap khelen: dunya vast aur khoobsurat lagti hai?
- [ ] **View:** `V` daba kar dono view mein khelen. Camera ki doori aur haath theek hain?
- [ ] **Girna:** larki ko dhamake se girayen. Girna asli lagta hai? Kapre theek hain?
- [ ] **Slash ka test:** webcam se 10 slash, kam se kam 8 pehchane jayen; baqi 5 ishare bhi.
- [ ] **Slash ka andaz:** waqt, rang aur circle ka size video jaisa?
- [ ] **Physics:** girne ki raftaar theek hai? Ghar ka bacha hua kona rahe ya gire?
