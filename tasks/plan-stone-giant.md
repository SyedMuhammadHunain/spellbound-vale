# Plan: Stone Giant, sota hua pahar (module 27 ka hissa)

Source spec: `SPEC-stone-giant.md`. Aap ki haan ke baghair kuch nahi banega.

**Tarteeb:** pehle do mushkil cheezein azmana (raftaar, aur chalte jism par khara hona) → phir larai → phir kahani.
Har kaam mein: pehle test, phir code, saare tests aur build, tasveer, alag commit.

## Phase 0: Bunyad
- [ ] **1. Jism aur raftaar ka imtihan.** 16 hisse, takreeban 420 patthar, khud draw hon; khara, leta (pahar) aur ek ghutne wale pose.
  Done: 48 m ka jism dikhe, 16 se zyada naye draw calls na hon. Check: test (patthar aur hisson ki ginti), tasveer dono view, FPS 45+
  paas khare ho kar, shadow poori dikhe. Pehle: kuch nahi. Files: `stone-giant-shape.js` (nayi), `tests/stone-giant-shape.test.js` (nayi)
- [ ] **2. Chalte jism par chalna.** Decks, saath uthaye jana, 40 degree se tez par phisalna, urr kar utarna.
  Done: har pose mein larki apni jagah se 0.2 m ke andar rahe. Check: test, aur browser mein pahar par khari ho kar use uthana.
  Pehle: 1. Files: `stone-giant-walk.js` (nayi), `player.js`, `tests/stone-giant-walk.test.js` (nayi)
- [ ] **3. Physics aur camera.** 24 tak chalne wali shaklein jo larki aur camera ko rokein; jism par lage patthar ki apni body na ho;
  larai mein camera 8 se 10 m peeche. Done: camera kabhi us ke andar na jaye. Check: test, browser, purane tests, FPS.
  Pehle: 2. Files: `physics.js`, `view.js`, `main.js`, `tests/stone-giant-physics.test.js` (nayi)

**Checkpoint A:** aap dekhein: size sahi lagta hai? uthna acha lagta hai? 45 FPS na mile to yahin ruk kar poochunga.

## Phase 1: Larai
- [ ] **4. Qawaid: toot-na.** 9 plates (3 darje), ghutne par baithna, baazu kohni se katna, 10 jadoo ka asar, do form, 30% wali hadd.
  Done: sab baatein bina drawing ke chalein. Check: test har jadoo aur har plate ka. Pehle: 1.
  Files: `stone-giant.js` (nayi), `tests/stone-giant.test.js` (nayi)
- [ ] **5. Chhe hamle.** Paon, haath, chattan, jhatakna, taali, dil ki roshni; har ek se pehle ishara, webcam par 40% lamba.
  Done: bina ishare koi chot nahi; sirf zameen se jeeta ja sake. Check: har hamle ka test, aur bot jo poori larai khele.
  Pehle: 4. Files: `stone-giant.js`, `tests/stone-giant.test.js`, `tests/stone-giant-bot.test.js` (nayi)
- [ ] **6. Larai dunya mein.** Jism aur qawaid jorna, har hisse ka `foe`, toote patthar sirf zameen se takrayein aur 5 s mein mit jayein,
  boss bar. Done: 10 jadoo browser mein asar karein, baazu girein, 100 se zyada khule patthar na hon. Check: test, browser, FPS 35+.
  Pehle: 3, 5. Files: `stone-giant-boss.js` (nayi), `stone-giant-shape.js`, `main.js`, `words.js`, `tests/stone-giant-boss.test.js` (nayi)
- [ ] **7. Wazan.** Qadam par tasveer ka jhukna (calm mein nahi), dhool ka ghera, uchalte kankar, kaanpte darakht, girne par lamha bhar slow;
  uthne ka manzar aur aakhri waar. Done: 3 se zyada chamak per second nahi; koi bhi key manzar chhor de. Check: test, video jaisi
  tasveerein, FPS. Pehle: 6. Files: `stone-giant-scenes.js` (nayi), `stone-giant-boss.js`, `tests/stone-giant-scenes.test.js` (nayi)

**Checkpoint B:** aap larai khelein: bhaari lagta hai? todne mein maza hai? mushkil magar insaf wali? Webcam se chalti hai?

## Phase 2: Jagah aur kahani
- [ ] **8. Stone crawler.** Naya chhota dushman, 0.9 s khar-khar ka ishara, 10 jadoo ka apna asar. Done: bina ishare hamla nahi.
  Check: test, browser. Pehle: kuch nahi. Files: `creatures.js`, `creature-shapes.js`, `foes.js`, `tests/creatures.test.js`
- [ ] **9. Sota pahar aur baad ka manzar.** Ghaas, jhonpri, bakri ka raasta, 3 patthar chehre; jeet ke baad nichla pahar, chashma, phool.
  25 m mein koi darakht ya patthar na ho. Done: chaarpaai haalat (pehle, larai, baad, reload) theek hon. Check: test, tasveer dono view.
  Pehle: 2 aur region-kit. Files: `stone-giant-region.js` (nayi), `forest.js`, `tests/stone-giant-region.test.js` (nayi)
- [ ] **10. Quest, Marn aur raaz.** 3 laal tukre, 3 chehre, jhonpri tak, larai, wapsi; do panne. Done: browser mein shuru se aakhir tak,
  reload ke baad wahin se. Check: test, browser. Pehle: 6, 8, 9. Files: `quests.js`, `story.js`, `secrets.js`, `stone-giant-region.js`
- [ ] **11. Inaam aur sab aik saath.** Warden's Grip (`3` se bare patthar), kitaab se dobara larai, teen haar ke baad narmi.
  Done: saare tests aur build pass; 45 / 35 FPS 1080p camera ke saath. Check: poori kahani mouse se, phir nakli haath se.
  Pehle: 7, 10. Files: `spells.js`, `stone-giant-region.js`, `main.js`, `tests/stone-giant-region.test.js`

**Checkpoint C (aakhir):** aap khelein: us ka size aur tabahi wesi hai jaisi aap chahte thay? Push sirf aap ke kehne par.

## Doosron ke saath sanjhi files
`main.js`, `physics.js`, `player.js`, `view.js`, `forest.js`, `creatures.js`, `creature-shapes.js`, `foes.js`, `spells.js`,
`quests.js`, `story.js`, `secrets.js`, `words.js`. Har ek mein sirf chhota sa jor; kaam apni nayi files mein. Aik waqt mein aik hi
agent kisi sanjhi file ko badle.

## Khatre
- **Raftaar:** Raja ki larai 42 FPS thi. Sab se bara khatra paas se poori screen par patthar aur dhool hai; is liye kaam 1 pehle.
  Kam parre to patthar 420 se ghatakar 300 aur dhool halki.
- **Chalte jism par physics:** engine khud uthakar nahi le jata; yeh hisaab hamara hoga (kaam 2). Kinare aur jor par atakna mumkin hai.
- **Webcam se urrna aur nishana:** main sirf nakli haath se test kar sakta hoon; asli haath se check aap karenge.
- **region-kit:** kaam 9 se 11 us par ruke hain; kaam 1 se 8 akele ban sakte hain.
