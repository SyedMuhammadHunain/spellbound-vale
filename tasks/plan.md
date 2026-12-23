# Plan: Pahar aur abshar (V2, hissa 12)

Source spec: `SPEC-mountains.md`.

**Tarteeb:** aik pathar aazmana → pahar ki shakal → jungle aur baadal → nadi → abshar → pathar ki qismein → aakhri checks. Do bare khatre (pathar ka tootna, unche paharon ki raftaar) shuru mein hi parkhe jayenge.

## Phase 1: Khatre aur pahar ki shakal
- [ ] **1. Aik pathar aazmana.** `Stylized Rocks.rar` download (21 MB, project se bahar). Aik pathar ko 600 tikon tak halka karna, door ke liye 60, aur band tukron mein kaatna. Check: tukre mil kar poora pathar banein; toote, uthe, heal ho; dunya ke rang mein baithe. **Bigar gaya to rukunga aur aap ko tasveer dikhaunga.** Files: `rocks.js` (nayi), `public/models/rocks.bin`, tests. Pehle: koi nahi
- [ ] **2. Kinare ke pahar.** 90–190 m ki nokili chotiyan, 2–3 qataron mein, beech mein wadiyan; neeche sabz, upar chattan, sab se unchi chotiyon par barf. Check: bagh se kam az kam 5 alag chotiyan dikhein; andar ki zameen, gaon aur jheelen na hilein. Files: `mountains.js` (nayi), `ground.js`, `land.js`, tests. Pehle: koi nahi
- [ ] **3. Bara pahar.** x 130, z 330 par 120 m uncha, 300 m chaura; ghoomta rasta choti tak, upar hamwar jagah; urne ki hadd upar. Check: test mein larki zameen se choti tak paidal pahunche; rasta kahin itna khara nahi ke wo ruk jaye; choti ke upar se ur sake. Files: `mountains.js`, `ground.js`, `paths.js`, `flight.js`, tests. Pehle: 2

**Checkpoint A:** bagh, hawa aur choti se tasveer; purani aur nayi raftaar baari baari. Hadd toote to pehle door ki zameen halki karunga.

## Phase 2: Paharon mein jaan
- [ ] **4. Bare pahar ka jungle.** Neeche ghana jungle, phir pine, jhaariyan aur pathar, phir chattan. Check: darakht aur pathar katein, jalein, uthein, heal hon; rasta khaali; khari dhalan par kuch hawa mein na latke. Files: `forest.js`, `meadow.js`, tests. Pehle: 3
- [ ] **5. Door ka jungle, baadal aur dhund.** Kinare ke paharon par sada darakht (sirf dekhne ke liye), chotiyon ke beech behte patle baadal, subah wadiyon mein dhund. Check: subah, shaam, raat, baarish aur barf mein theek; barf upar se neeche aaye. Files: `far-forest.js` (nayi), `sky.js`, `land.js`, tests. Pehle: 2

## Phase 3: Nadi
- [ ] **6. Nadi ka rasta aur behta pani.** Pahar ke daaman se jheel (x 205, z 60) tak 250 m, 5–8 m chauri, ghutnon tak gehri; tang jagah tez aur safed, chauri jagah sukoon. Check: har jagah neeche hi jaye; kisi gaon se na guzre; us ke andar kuch na uge. Files: `river.js` (nayi), `ground.js`, `water.js`, `forest.js`, tests. Pehle: 3
- [ ] **7. Nadi jawab de.** Phal, pattay aur lakri beh kar jheel tak jayein; chheente, aag bujhna aur bijli jheel ki tarah; paar jane ke pathar; kinare par sarkanday aur willow. Check: test mein seb jheel tak pahunche; talaab aur jheelen pehle jaisi. Files: `physics.js`, `spells.js`, `falling-leaves.js`, `river.js`, tests. Pehle: 6

**Checkpoint B:** pahar se nadi ke saath jheel tak chal kar tasveerein aur raftaar. Kaam nahi rukega.

## Phase 4: Abshar
- [ ] **8. Qareeb wala abshar.** 45 m uncha, 8 m chaura, bagh ki taraf; upar chhoti nadi, chattani kinara, peeche khokhli jagah, neeche talaab. Upar mota neela pani, girte hue safed dhaage. Check: samne, neeche aur peeche khari ho sake; pani ki tasveer dohrati na dikhe; door se bhi nazar aaye. Files: `waterfall.js` (nayi), `mountains.js`, `rocks.js`, `main.js`, tests. Pehle: 1, 6
- [ ] **9. Jhaag, dhuwan aur roshni.** Ubalti jhaag, bahar jate ghere, uchhalti boondein, hawa ke saath urta dhuwan; dhoop mein halki qaus-e-quzah, chaand mein chamak. Check: din, shaam, raat, baarish aur barf ki tasveerein. Files: `waterfall.js`, `day.js`, tests. Pehle: 8
- [ ] **10. Abshar jawab de.** Larki, pathar ya tane ke gird pani phate aur phir jur jaye; giri cheez nadi mein jaye; dhamake aur bijli se boondon ki deewar; aag bhaap ban kar bujhe; toofan pani ko morhe. Check: har asar ke baad pani khud theek ho. Files: `waterfall.js`, `physics.js`, `spells.js`, tests. Pehle: 7, 9
- [ ] **11. Door wala abshar.** Kinare ki do chotiyon ke beech, 100 m, patla; neeche dhuwen ka baadal, jungle ke peeche gum. Check: hawa aur unchi zameen se nazar aaye. Files: `waterfall.js`, `mountains.js`, tests. Pehle: 5, 9

## Phase 5: Pathar aur aakhir
- [ ] **12. Pathar ki 6 qismein.** Bari chattan (8–10 m), sutoon, chapti silein, gol pathar, kankar, kai wale; har aik apni jagah, purane bhi rahein. Bari chattan darja ba darja toote. Check: kankar ke siwa har qism toote, lurhke, uthe aur heal ho; baarish aur abshar ke paas geele. Files: `rocks.js`, `trees.js`, `forest.js`, `river.js`, tests. Pehle: 1, 4, 7
- [ ] **13. Naam, raftaar aur docs.** Pathar banane wale ka naam license file aur shuru ke page par. 1080p, camera ke saath: bagh, jungle, abshar ke samne aur choti par 45+; abshar par 5 dhamake 35+. Waqt aur mausam ke 12 mel, dono view. Izafa 5 MB tak; build sirf localhost se baat kare; `SPEC.md` aur naqsha update. Pehle: sab

**Checkpoint C:** aap khelen: kya pahar zinda lagte hain? Abshar khoobsurat hai? Choti tak chalna mazedar hai?

Har kaam mein: pehle test, phir code, saare 483 purane tests (`npm test`) aur `npm run build`, pehle/baad ki tasveer, alag commit. Push nahi.

## Khatre
- **Pathar ka pack:** abhi andar se dekha nahi. Theek na katay to code se bane pathar lagenge; is liye kaam 1 sab se pehle hai.
- **Raftaar:** unche pahar, behta pani aur dhuwan, teenon mehnge hain. Kaam 3, 5, 9 aur 12 ke baad naapunga. Zaroorat pare to pehle dhuwan aur door ka jungle kam; phir bhi na bane to aap se poochunga.
- **Khari dhalan:** zameen 2 m ke tukron se bani hai, is liye abshar ki deewar bhaddi lag sakti hai. Us ke aage bari chattanein lagaunga.
- **Purane tests:** jo unchai, urne ki hadd ya darakhton ki jagah dekhte hain, un mein sirf numbers badlenge, aur commit mein likhunga. 3 physics tests kabhi kabhi khud girte hain; unhe akele dobara chalaunga aur bataunga.

## "Shuru karo" ka matlab haan hoga
- is plan aur `SPEC-mountains.md` par, "Decided without asking" samet
- `tasks/plan.md` aur `tasks/todo.md` mein hissa 11 ke (bane hue) plan ki jagah ye plan rakhne par. Aap ke khule checks nayi list ke neeche mehfooz rahenge.
- spec aur plan ke pehle commit par
- **Is mein shamil nahi:** push, aur agle hisson ke downloads (sabziyan, ghar).
