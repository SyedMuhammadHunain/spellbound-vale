# Plan: Demon Rani, aakhri boss (V3, hissa 28)

Source spec: `SPEC-demon-rani.md` (approved; "new" wale hisse abhi manzoor hone baqi). Is se pehle `region-kit` aur baqi boss ban sakte hain; yeh hissa akela bhi chal sake.

**Tarteeb:** pehle sab se mushkil cheez azmana (zameen hata kar jazeera, raftaar), phir Rani ka jism, phir taqatein, aakhir mein kahani aur anjaam. Har kaam mein: pehle test, phir code, saare tests aur build, tasveer, alag commit.

## Phase 0: Bunyad
- [ ] **1. Farsh badalne ka switch.** Kya: `groundHeight` jazeere ka farsh de, paani band, zameen ke blocks naye banein. Ho gaya jab: khali gol farsh par chal, urr aur gira sakein, aur wapas aane par zameen bilkul pehle jaisi. Check: test (farsh, kinara, wapsi), browser. Pehle: koi nahi. Files: `realm.js` (nayi), `ground.js`, `land-blocks.js`, `isle.js` (nayi), `tests/isle.test.js`
- [ ] **2. Zameen hatana aur wapas lana.** Kya: zameen ka sab drawing aik group mein, updates band, structures side par. Ho gaya jab: jazeere par zameen ki koi cheez na dikhe na takraye; 10 baar aane jane par kuch na bache. Check: test (structures wahi), browser, FPS 45+ khali jazeere par, draw calls gin kar. Pehle: 1. Files: `realm.js`, `world.js`, `main.js`, `physics.js`, `tests/realm.test.js`

**Checkpoint A:** jazeera 45 FPS na de, ya zameen wapsi par bigre, to ruk kar aap se poochunga.

## Phase 1: Jazeera aur Rani
- [ ] **3. Jazeera.** Kya: chattan, baadal, 10 mujassame, bare chhote pathar, beech ka chamakta nishan (har taqat ka rang aur shakal). Ho gaya jab: sab kuch kate, uthe, toote; 6 nishan aik nazar mein alag. Check: test (hadein), har nishan ki tasveer, FPS. Pehle: 2. Files: `isle.js`, `isle-view.js` (nayi), `isle-sign.js` (nayi), `tests/isle.test.js`
- [ ] **4. Rani ka jism.** Kya: chuna hua model (`rani.bin`, kit ke `tools/make-actor.js` se), zirah, seeng, taj, zanjeerein, chadar, chehra. Ho gaya jab: har taraf se poori kapron mein, 40 tak tukre tootein, 30,000 triangle tak. Check: test, tasveerein, aap ka intikhab. Pehle: 3; model par aap ki haan. Files: `rani-shape.js`, `rani-armour.js` (nayi), `public/models/rani.bin`, `public/models/LICENSE.txt`, `tests/rani-shape.test.js`
- [ ] **5. Door wali shakal wahi jism.** Kya: model se `still` aur `head`; har gire boss par heera zyada roshan. Ho gaya jab: chehra door se kabhi na dikhe, 15,000 triangle se kam, door aur paas aik hi pehchani jaye. Check: `far-shape` ke tests, do tasveerein saath, FPS zameen par pehle jitna. Pehle: 4. Files: `rani-far.js` (nayi), `far-shape.js`, `sky.js`, `tests/far-shape.test.js`

**Checkpoint B:** aap tasveerein dekhen: kya yeh wahi hai jo pahaaron ke peeche thi, aur kaafi shaandar hai?

## Phase 2: Larai
- [ ] **6. Shahab, haath, fauj.** Kya: qawaid (bina drawing) aur un ka roop; sunehri patti. Ho gaya jab: har waar se pehle ishara (webcam par 40 % lamba); haath kinare ka hissa hamesha ke liye tore. Check: har waar ka test, browser, FPS 35+. Pehle: 3, 4. Files: `demon-rani-boss.js` (nayi), `rani-attacks.js` (nayi), `isle.js`, `region-demon-rani.js` (nayi), `tests/rani.test.js`
- [ ] **7. Zinda mujassame aur heere ki nazar.** Ho gaya jab: mujassame chalein aur katein; laal kiran se pathar ke peeche bach sakein. Check: test (aar), browser, FPS. Pehle: 6. Files: `demon-rani-boss.js`, `rani-attacks.js`, `isle.js`, `tests/rani.test.js`
- [ ] **8. Duniya ulti.** Kya: `setPull`, pathar aur jadoogarni upar, urr kar chalana, narmi se utarna. Camera nahi ghoomta. Ho gaya jab: 8 second baad sab neeche, koi cheez aasman mein na atke. Check: test, browser dono view, FPS. Pehle: 6. Files: `physics.js`, `player.js`, `demon-rani-boss.js`, `rani-attacks.js`, `tests/rani-pull.test.js`
- [ ] **9. Teen form, gir kar dobara, das jadoo.** Kya: joriyan, chhota jazeera, heera khula; har jadoo ka asar; form save ho (kit se). Ho gaya jab: hara hua usi form se shuru ho, reload ke baad bhi; koi aik jadoo akela na jitaye. Check: test (bot larai 5 se 8 minute), browser sirf mouse se. Pehle: 7, 8. Files: `demon-rani-boss.js`, `region-demon-rani.js`, `rani-shape.js`, `tests/rani.test.js`, `tests/rani-bot.test.js`

**Checkpoint C:** aap teeno form khelen: mushkil magar insaf wali? Webcam se ishare waqt par chalte hain?

## Phase 3: Kahani aur anjaam
- [ ] **10. Aakhri aasman (quest).** Kya: Edwin, teen chingariyan, baagh ka nishan, `E`, bara haath upar le jaye, baadal phatna. Ho gaya jab: chhe boss se pehle quest band; developer switch se akela khule. Check: test, browser mein poora, reload. Pehle: 9. Files: `region-demon-rani.js`, `isle-sign.js`, `tests/rani-story.test.js`; kit mein "chhe gire" ki shart na ho to `quests.js`
- [ ] **11. Aakhri waar.** Kya: `6` se heera phate, waqt ruke, jamni duniya, chup, laal roshni aur baadal. Ho gaya jab: chamak had mein, khilari zameen par wapas, save. Check: test (chamak), tasveerein, FPS. Pehle: 9. Files: `demon-rani-boss.js`, `rani-attacks.js`, `tests/rani-scenes.test.js`
- [ ] **12. Baad ki duniya.** Kya: aasman khali, lanterns aur shahab, sitara topi aur roshni, "The End", kitaab se dobara, do raaz. Ho gaya jab: reload ke baad bhi aasman khali; baqi sab khela ja sake. Check: test, poora khel browser mein, saare tests, build, raftaar, sirf localhost. Pehle: 10, 11. Files: `far-shape.js`, `region-demon-rani.js`, `tests/rani-story.test.js`

**Checkpoint D (aakhir):** aap khelen: poore khel ka sab se bara lamha hai?

## Doosron ke saath saanjhi files
`ground.js`, `land-blocks.js`, `world.js`, `main.js` (sirf task 2), `physics.js`, `player.js`, `quests.js`, `far-shape.js`, `sky.js`, `public/models/LICENSE.txt`. In par aik waqt mein aik hi agent kaam kare.
`region-kit` pehle bana hona chahiye; us se chahiye: boss ke qawaid, patti, form, dobara, aakhri waar, kitaab; saath mein `form` ka save, "chhe boss gire" wali shart, aur developer switch.

## Khatre
- **Farsh ka switch:** bohat si files `groundHeight` poochti hain; koi cheez purani jagah yaad rakhe to jazeere par ghalat hogi. Is liye yeh pehla kaam hai.
- **Model:** muft mein sach mein shaandar rani nahi mili; shaan zirah, seeng aur heere se aayegi.
- **Raftaar:** zameen hatne se jagah banti hai, magar bara jism screen bhar deta hai; har kaam par FPS napna.
- **Webcam:** main sirf nakli haath se test kar sakta hoon.
