# Plan: Andhera jangal aur Demon Raja (V3, hisse 24 aur 25)

Source specs: `SPEC-dark-forest.md`, `SPEC-demon-raja.md`. Hisse 18–23 ban chuke aur push ho chuke hain.

**Tarteeb:** pehle mushkil cheezein azmana → do agents aik saath (jangal, Raja), har aik apni copy mein → main jor kar check karunga. Har kaam mein: pehle test, phir code, saare tests aur build, tasveer, alag commit.

## Phase 0: Bunyad (main khud)
- [ ] **1. Raftaar ka imtihan.** 35 m ke darakht aur dhund shumal-mashriq ke jangal mein. Check: dono view, din aur raat, 45+ FPS. Sheher ki chhatein bhi 43 se 45+ par. Files: `dark-trees.js` (nayi), `forest.js`, `forest-view.js`
- [ ] **2. Jagah aur larai ka rasta.** Qile ki hamwar zameen; larai ghere ke bahar bhi chale. Check: purana ghera bilkul pehle jaisa. Files: `ground.js`, `dark-forest.js` (nayi), `combat.js`, `creatures.js`. Pehle: 1

## Phase 1A: Jangal (agent 1)
- [ ] **3. Jangal ka roop.** Jarein, kaai, kaante, chamakte mushroom, andhera, jhapakti aankhein, kawway, qile par toofani badal. Check: din mein bhi andhera, magar khela ja sake; sab kuch katay aur jalay; jhaaru par badal narmi se darwaze par utaare. Pehle: 2
- [ ] **4. Kala qila.** Pul, darwaza, sehan, 4 tower, takht ka hall. Check: sab toot-ta aur heal hota hai; hall larai se pehle khud theek ho. Files: `castle.js` (nayi), `building-parts.js`. Pehle: 2
- [ ] **5. Shadow knight.** Do hamle aur dhaal. Check: har hamle se pehle ishara; 9 jadoo ka apna asar. Files: `creatures.js`, `creature-shapes.js`. Pehle: 2
- [ ] **6. Raste ke dushman.** Chhote groh jo paas aane par jaagen; girne par aakhri pur-sukoon jagah se dobara. Check: larai mein 35+ FPS. Pehle: 3, 5
- [ ] **7. Quest 6 aur do raaz.** Rolf, teen jamni aag (baraf, hawa, larai), darwaza; safed hiran aur gumshuda panna. Check: Edwin se khule darwaze tak browser mein poora, reload ke baad wahin se. Files: `quests.js`, `story.js`, `secrets.js`. Pehle: 4, 6

## Phase 1B: Demon Raja (agent 2, pehle aik khali maidan mein)
- [ ] **8. Raja ka jism.** Computer par maujood muft jism aur harkatein; zirah, seeng, taj, chadar, talwar hamari. Check: har taraf se tasveer, kuch aar paar na ho, har tukra toote. Files: `raja-shape.js` (nayi). Pehle: 2
- [ ] **9. Pehla form.** Talwar ke 3 waar, kali aag ki lakeerein, 8 teer; oopar jaan ki sunehri patti. Check: bina ishare koi chot nahi. Files: `raja.js` (nayi). Pehle: 8
- [ ] **10. Doosra form.** Aadhi jaan par zirah phatay, chhat urray; girta sitara aur kala suraj. Check: toota seeng aur tooti talwar us ke hamle kamzor karein; mouse se jeeta ja sake. Pehle: 9
- [ ] **11. Entrance aur aakhri waar.** Mashaalein, do jumlay, phir waqt rukna aur hazaar tukre, paharon ke peeche laal roshni. Check: koi bhi key entrance chhor de; chamak ki hadd test mein. Files: `raja-scenes.js` (nayi). Pehle: 10
- [ ] **12. Black Flame (`0`).** Aag ka dragon, apna scene, icon aur pose. Panje ka ishara sirf tab rakhunga jab purane ishare kharab na hon, warna `0` aur khuli hatheli. Files: `black-flame.js` (nayi), `gestures.js`. Pehle: 2

## Phase 2: Jorna (main khud)
- [ ] **13. Raja qile mein.** Hall ke darwaze se larai, jeet ke baad halka jangal, sheher ki lanterns, Edwin ki baat, kitaab se dobara larai. Pehle: 7, 11, 12
- [ ] **14. Sab aik saath.** Poori kahani browser mein, saare tests, build, raftaar, sirf localhost, docs. Pehle: 13

**Checkpoint 1 (kaam 1 ke baad):** 45 FPS na mile to ruk kar aap se poochunga.
**Checkpoint 2 (aakhir):** aap khelen: jangal darauna aur khoobsurat hai? Raja mushkil magar insaf wala hai? Ishare webcam se chalte hain?

## Khatre
- **Raftaar:** bare darakht, dhund aur larai aik saath sab se bhari hain, is liye yeh pehla kaam hai.
- **Raja ka roop:** muft jism sada hai, sari shaan zirah se aayegi. Tasveer achi na lage to behtar model dhoond kar aap se poochunga.
- **Webcam:** main sirf nakli haath se test kar sakta hoon. Asli haath se check aap karenge.

## "Shuru karo" ka matlab haan hoga
- dono spec, yeh plan, do agents, aur specs aur plan ke commit par
- `tasks/plan.md` aur `tasks/todo.md` mein yeh plan rakhne par; aap ke khule checks mehfooz rahenge
- Demon Rani ka naya model (purana kaam 18) us ki larai wale hisse 28 mein le jane par
- **Is mein shamil nahi:** koi download, aur push
