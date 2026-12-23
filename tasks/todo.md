# Kaam: Pahar aur abshar

## Phase 1: Khatre aur pahar ki shakal
- [x] **1. Aik pathar aazmana.** `Stylized Rocks.rar` download (21 MB, project se bahar). Aik pathar ko 600 tikon tak halka karna, door ke liye 60, aur band tukron mein kaatna. Check: tukre mil kar poora pathar banein; toote, uthe, heal ho; dunya ke rang mein baithe. **Bigar gaya to rukunga aur aap ko tasveer dikhaunga.** Files: `rocks.js` (nayi), `public/models/rocks.bin`, tests. Pehle: koi nahi
- [x] **2. Kinare ke pahar.** 90–190 m ki nokili chotiyan, 2–3 qataron mein, beech mein wadiyan; neeche sabz, upar chattan, sab se unchi chotiyon par barf. Check: bagh se kam az kam 5 alag chotiyan dikhein; andar ki zameen, gaon aur jheelen na hilein. Files: `mountains.js` (nayi), `ground.js`, `land.js`, tests. Pehle: koi nahi
- [x] **3. Bara pahar.** x 130, z 330 par 120 m uncha, 300 m chaura; ghoomta rasta choti tak, upar hamwar jagah; urne ki hadd upar. Check: test mein larki zameen se choti tak paidal pahunche; rasta kahin itna khara nahi ke wo ruk jaye; choti ke upar se ur sake. Files: `mountains.js`, `ground.js`, `paths.js`, `flight.js`, tests. Pehle: 2

- [x] **Checkpoint A:** bagh, hawa aur choti se tasveer; purani aur nayi raftaar baari baari. Hadd toote to pehle door ki zameen halki karunga.

## Phase 2: Paharon mein jaan
- [x] **4. Bare pahar ka jungle.** Neeche ghana jungle, phir pine, jhaariyan aur pathar, phir chattan. Check: darakht aur pathar katein, jalein, uthein, heal hon; rasta khaali; khari dhalan par kuch hawa mein na latke. Files: `forest.js`, `meadow.js`, tests. Pehle: 3
- [x] **5. Door ka jungle, baadal aur dhund.** Kinare ke paharon par sada darakht (sirf dekhne ke liye), chotiyon ke beech behte patle baadal, subah wadiyon mein dhund. Check: subah, shaam, raat, baarish aur barf mein theek; barf upar se neeche aaye. Files: `far-forest.js` (nayi), `sky.js`, `land.js`, tests. Pehle: 2

## Phase 3: Nadi
- [x] **6. Nadi ka rasta aur behta pani.** Pahar ke daaman se jheel (x 205, z 60) tak 250 m, 5–8 m chauri, ghutnon tak gehri; tang jagah tez aur safed, chauri jagah sukoon. Check: har jagah neeche hi jaye; kisi gaon se na guzre; us ke andar kuch na uge. Files: `river.js` (nayi), `ground.js`, `water.js`, `forest.js`, tests. Pehle: 3
- [x] **7. Nadi jawab de.** Phal, pattay aur lakri beh kar jheel tak jayein; chheente, aag bujhna aur bijli jheel ki tarah; paar jane ke pathar; kinare par sarkanday aur willow. Check: test mein seb jheel tak pahunche; talaab aur jheelen pehle jaisi. Files: `physics.js`, `spells.js`, `falling-leaves.js`, `river.js`, tests. Pehle: 6

- [x] **Checkpoint B:** pahar se nadi ke saath jheel tak chal kar tasveerein aur raftaar. Kaam nahi rukega.

## Phase 4: Abshar
- [ ] **8. Qareeb wala abshar.** 45 m uncha, 8 m chaura, bagh ki taraf; upar chhoti nadi, chattani kinara, peeche khokhli jagah, neeche talaab. Upar mota neela pani, girte hue safed dhaage. Check: samne, neeche aur peeche khari ho sake; pani ki tasveer dohrati na dikhe; door se bhi nazar aaye. Files: `waterfall.js` (nayi), `mountains.js`, `rocks.js`, `main.js`, tests. Pehle: 1, 6
- [ ] **9. Jhaag, dhuwan aur roshni.** Ubalti jhaag, bahar jate ghere, uchhalti boondein, hawa ke saath urta dhuwan; dhoop mein halki qaus-e-quzah, chaand mein chamak. Check: din, shaam, raat, baarish aur barf ki tasveerein. Files: `waterfall.js`, `day.js`, tests. Pehle: 8
- [ ] **10. Abshar jawab de.** Larki, pathar ya tane ke gird pani phate aur phir jur jaye; giri cheez nadi mein jaye; dhamake aur bijli se boondon ki deewar; aag bhaap ban kar bujhe; toofan pani ko morhe. Check: har asar ke baad pani khud theek ho. Files: `waterfall.js`, `physics.js`, `spells.js`, tests. Pehle: 7, 9
- [ ] **11. Door wala abshar.** Kinare ki do chotiyon ke beech, 100 m, patla; neeche dhuwen ka baadal, jungle ke peeche gum. Check: hawa aur unchi zameen se nazar aaye. Files: `waterfall.js`, `mountains.js`, tests. Pehle: 5, 9

## Phase 5: Pathar aur aakhir
- [ ] **12. Pathar ki 6 qismein.** Bari chattan (8–10 m), sutoon, chapti silein, gol pathar, kankar, kai wale; har aik apni jagah, purane bhi rahein. Bari chattan darja ba darja toote. Check: kankar ke siwa har qism toote, lurhke, uthe aur heal ho; baarish aur abshar ke paas geele. Files: `rocks.js`, `trees.js`, `forest.js`, `river.js`, tests. Pehle: 1, 4, 7
- [ ] **13. Naam, raftaar aur docs.** Pathar banane wale ka naam license file aur shuru ke page par. 1080p, camera ke saath: bagh, jungle, abshar ke samne aur choti par 45+; abshar par 5 dhamake 35+. Waqt aur mausam ke 12 mel, dono view. Izafa 5 MB tak; build sirf localhost se baat kare; `SPEC.md` aur naqsha update. Pehle: sab

- [ ] **Checkpoint C:** aap khelen: kya pahar zinda lagte hain? Abshar khoobsurat hai? Choti tak chalna mazedar hai?

Har kaam mein: pehle test, phir code, saare 483 purane tests (`npm test`) aur `npm run build`, pehle/baad ki tasveer, alag commit. Push nahi.

## Pichhle hisson se: aap ke khel kar dekhne wale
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
