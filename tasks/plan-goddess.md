# Plan: Badalon ka mandir aur Goddess Aurelle (V3, hissa 27 `goddess`)

Source spec: `SPEC-goddess.md`. region-kit pehle se maan liya hai; jo cheez us se chahiye wo spec mein "Needs from region-kit" mein hai. Is plan ko spec aur aap ki haan ke baad hi banana hai.

**Tarteeb:** pehle raftaar azmana → jagah aur oopar jaana → kahani aur dushman → Goddess → jorna. Har kaam mein: pehle test, phir code, saare tests aur build, browser mein tasveer, alag commit.

## Phase 0: Imtihan
- [ ] **1. Raftaar ka imtihan.** 110 m oopar farsh, 12 satoon aur badalon ka ghera (kacha dhancha). Done: ginti (pieces, draw calls) likhi ho. Check: FPS, dono view, din, raat, baarish, neeche poori zameen nazar aate hue 45+. Pehle: region-kit. Files: `sky-temple.js`, `sky-temple-view.js` (nayi), `main.js`

## Phase 1: Jagah
- [ ] **2. Mandir.** Chattan, seerhiyan, satoon, bara aaina, 3 bagh aur roshni ke pul. Done: satoon aur aaine tootein aur 20 s baad jurein, farsh na toote, loose pieces 2 s mein gayab. Check: test (ginti 900 se kam, mend), browser mein chal kar. Pehle: 1. Files: `sky-temple.js`, `sky-temple-shapes.js` (nayi), `surface.js` (marble), `tests/sky-temple.test.js`
- [ ] **3. Roop.** Badal, narm kirnein, sunehre chiraag, door se chamak, geela marble. Done: din, raat, baarish tasveer mein alag pehchane jayein. Check: tasveerein, FPS 45+, door ke maidan ki raftaar pehle jaisi. Pehle: 2. Files: `sky-temple-view.js`, `sky-temple-shapes.js`, `main.js`
- [ ] **4. Oopar jaana aur girna.** 3 patang aur hawa ka raasta, quest se pehle band badal, girne par hawa bachaye. Done: `F` ke bina oopar pohanche; girna hamesha pakki zameen par khatam ho. Check: test (dono tarah ka girna, aakhri point na jaye), browser. Pehle: 2. Files: `wind-column.js` (nayi), `player.js`, `combat.js`, `tests/wind-column.test.js`

**Checkpoint 1:** FPS na mile to ruk kar aap se poochunga. Mandir ki tasveerein aap dekhen, tab aage.

## Phase 2: Dushman aur kahani
- [ ] **5. Teen makhlooq.** Pathar ka muhafiz, aaina patange, badal ka mendha. Done: har hamle se pehle ishara; das jadoo ka asar; farsh mandir ka ho, neeche ki zameen ka nahin. Check: test har hamle ka, 6 jaag kar 35+ FPS. Pehle: 2. Files: `creatures.js`, `creature-shapes.js`, `foes.js`, `combat.js`, `tests/creatures.test.js`
- [ ] **6. Quest, log, raaz.** Maelis, Cael, 3 suraj pyale, ghanti aur toota but. Done: kahani shuru se Aurelle ke darwaze tak chale, reload ke baad wahin se. Check: test, browser mein mouse aur nakli haath se. Pehle: 4, 5. Files: `goddess-story.js` (nayi), `quests.js`, `story.js`, `people-looks.js`, `secrets.js`

## Phase 3: Aurelle
- [ ] **7. Jism aur libaas.** Maujood female jism aur harkatein `goddess.bin` mein (bake script repo mein nahi, chhota sa likhna hoga); band lamba libaas, zirah, taj, asa, par. Done: har taraf se poori tarah dhaki hui, kuch aar paar na ho, har tukra toote, 12,000 triangles tak. Check: tasveerein **aap ko dikhani hain**. Pehle: 1. Files: `scripts/bake-goddess.mjs` (nayi), `public/models/goddess.bin`, `goddess-shape.js` (nayi), `public/models/LICENSE.txt`
- [ ] **8. Pehla form.** Suraj ka neza, subah ki hawa, jaagte but, aaina ghera; jaan ki patti. Done: ishare wala raasta hi chot wala raasta ho. Check: test har hamle ka, bina ishare koi chot nahi, mouse se browser mein. Pehle: 5, 7. Files: `goddess.js`, `goddess-magic.js`, `goddess-boss.js` (nayi), `tests/goddess.test.js`
- [ ] **9. Doosra form aur das jadoo.** Raat, par, do halqe, teen subah. Done: har jadoo ka apna asar, akela koi na jeete, 2 se 4 minute ki larai. Check: test, bot test, larai mein 35+ FPS. Pehle: 8. Files: `goddess.js`, `goddess-magic.js`, `goddess-boss.js`, `tests/goddess-bot.test.js`
- [ ] **10. Manzar.** Aamad, suraj ka jaana, aakhri waar, phir seerhiyon par dost. Done: koi bhi key aamad chhor de; kitaab se dobara larai. Check: chamak ki hadd test mein, tasveerein. Pehle: 9. Files: `goddess-scenes.js` (nayi), `goddess-boss.js`, `day.js`, `words.js`
- [ ] **11. Inaam: Wings of Dawn.** Leap ke dauran `Q` se doosri leap, chhote roshni ke par; 1.5 s aaram. Done: sirf Aurelle ko harane ke baad, save mein rahe. Check: test, purani leap bilkul waisi. Pehle: 10. Files: `fight.js`, `player.js`, `girl-extras.js`, `tests/leap.test.js`

## Phase 4: Jorna
- [ ] **12. Sab aik saath.** Poori kahani browser mein, saare tests, build, FPS, docs aur capability map. Done: spec ke saare success criteria. Check: test, browser, FPS. Pehle: 3, 6, 11. Files: `main.js`, `CAPABILITY-MAP-V3.md`, `SPEC-goddess.md`

**Checkpoint 2:** aap khelen: mandir khoobsurat hai? Aurelle shandaar aur khatarnak magar insaf wali hai? Raat wala lamha yaad rehta hai? Webcam se ishare chalte hain?

## Doosron ke saath saanjhi files
`main.js`, `combat.js`, `fight.js`, `creatures.js`, `creature-shapes.js`, `foes.js`, `player.js`, `quests.js`, `story.js`, `words.js`, `people-looks.js`, `secrets.js`, `surface.js`, `day.js`, `girl-extras.js`, `public/models/LICENSE.txt`, `CAPABILITY-MAP-V3.md`. Apni cheezein nayi files mein rahengi; in mein sirf chhoti lines. Jorte waqt aik aik kar ke.

## Khatre
- **Raftaar:** oopar se poori zameen nazar aati hai aur ye abhi napi nahi gayi. Is liye kaam 1 pehle. Kam karne ke liye: satoon, badal, aaine ke tukre.
- **Libaas:** sada jism par lamba chogha code se banana mushkil hai; tasveer achi na lage to aap se pooch kar behtar model dhoondunga.
- **Oopar ki larai:** creatures aur girti cheezein abhi sirf zameen ko farsh samajhti hain; ye region-kit ya kaam 5 mein theek hona zaroori hai.
- **Webcam:** main sirf nakli haath se test kar sakta hoon.
