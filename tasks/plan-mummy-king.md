# Plan: Sahra, pyramid aur Mummy King (V3, hisse 27 ka aik tukra)

Source spec: `SPEC-mummy-king.md`. Status: proposed. Pehle aap spec aur plan dono par haan kahenge, phir code.

**Tarteeb:** pehle do khatre azmana (sahra ki zameen, pyramid ke andar camera) → phir jagah → phir dushman aur Badshah → aakhir mein kahani aur jor. Har kaam mein: pehle test, phir code, saare tests aur build, tasveer, alag commit. `region-kit` pehle banta hai: region load/unload, boss patti, forms, aakhri waar, quest aur save wahi deta hai; `main.js` ko koi kaam nahi chherta.

## Phase 0: Imtihan
- [ ] **1. Sahra ki zameen aur narm kinara.** Kya: `desertAt`, teelay, rang (hari → peeli → ret), ghaas, phool aur darakht kam hona, village se rasta.
  - Ho gaya jab: kahin sakht lakeer nahi; teelon par chala ja sake; baaqi zameen pehle jaisi.
  - Check: `tests/desert.test.js`; browser mein zameen aur jhaaru se tasveer; FPS 45+. Pehle: kuch nahi
  - Files: `region-mummy-king.js` (nayi), `ground.js`, `land.js`, `meadow.js`, `forest.js` (`paths.js` mein sirf aik line)
- [ ] **2. Kamre aur camera ka imtihan.** Kya: sada dabbon se aik rasta (5 m) aur aik hall, chhat ke saath.
  - Ho gaya jab: camera deewar ke paar na jaye, wo nazar aati rahe, andar udaan band.
  - Check: browser mein dono view, har kone par tasveer; FPS 45+. Pehle: 1
  - Files: `pyramid.js` (nayi), `player.js`, `view.js` (sirf zarurat par), `region-mummy-king.js`

**Checkpoint 1:** kinara aur camera dono theek hon. Camera tang lage to kamre bare karunga ya aap se poochunga.

## Phase 1: Jagah
- [ ] **3. Ret ka roop aur harkat.** Kya: lehron wali lakeerein, teelon par urti ret, qadam ke nishan, chhota bagola, jadoo par sunehri dhool.
  - Ho gaya jab: ret painted style mein hilti dikhe, door par jhilmilahat na ho.
  - Check: tasveer din aur raat; draw calls ginna (limit spec mein); FPS. Pehle: 1
  - Files: `desert-sand.js` (nayi), `plants.js`, `effects.js`, `region-mummy-king.js`
- [ ] **4. Mausam aur rang.** Kya: sahra mein baarish, barf, geelapan, safedi aur bijli band; garam rang.
  - Ho gaya jab: bahar baarish dikhe, andar zameen sookhi; meadow ka mausam waisa hi.
  - Check: test (dry ghera); browser mein baarish aur barf, kinare ke dono taraf. Pehle: 1
  - Files: `paint.js`, `weather.js`, `storm-strikes.js`, `region-mummy-king.js`
- [ ] **5. Nakhlistan, karwan, bari dukaan, pathar ke chehray.** Kya: paani, khajoor, khaime, 2 baithe oont, 4 log, dukaan, 2 chehray.
  - Ho gaya jab: sab toote aur heal ho; log kabhi zakhmi na hon; `E` se baat.
  - Check: test (kuch paani ya deewar mein nahi); purane paani ke tests; tasveer; FPS. Pehle: 1
  - Files: `desert-camp.js` (nayi), `ground.js` (chashma, waterfall wale pool se pehle), `people-looks.js`, `region-mummy-king.js`
- [ ] **6. Pyramid bahar aur andar.** Kya: 6 seerhiyan, darwaza, 5 kamre, mazboot deewarein (`isFixed`), sunehri daraar wali tootne wali deewarein, boot, martaban, deewar ki roshni.
  - Ho gaya jab: limit ke andar pieces; bahar hon to andar na bane (aur ulta); jaane par sab theek ho jaye.
  - Check: test (pieces ki ginti, raste band nahi); browser; FPS 45+. Pehle: 2
  - Files: `pyramid.js`, `pyramid-shapes.js` (nayi)
- [ ] **7. Phande aur roshni ki paheliyan.** Kya: 3 phande, 2 paheliyan, sheeshay `E`, telekinesis aur hawa se ghoomein.
  - Ho gaya jab: har phande se pehle ishara; paheli kabhi kharab na ho sake; jaan nahi katti, darwaze par wapas.
  - Check: `tests/light-puzzle.test.js`, phandon ke tests; mouse aur ishare se browser mein hal. Pehle: 6
  - Files: `light-puzzle.js`, `pyramid-traps.js` (nayi), `pyramid.js`, `region-mummy-king.js`

**Checkpoint 2:** aap andar ghoom kar dekhen: maza aata hai? Paheli samajh aati hai?

## Phase 2: Larai
- [ ] **8. Teen dushman.** Kya: sand eel, scarab ka ghol, kapre wala pehredaar.
  - Ho gaya jab: har hamle se pehle ishara; 10 jadoo ka apna asar; khoon nahi.
  - Check: tests har hamle ke; larai mein FPS 35+. Pehle: 1
  - Files: `creatures.js`, `creature-shapes.js`, `foes.js`, `region-mummy-king.js`
- [ ] **9. Badshah ka jism.** Kya: `raja.bin` wala jism aur harkatein (`actor.js` se); patti, maska, taj, asa, scarab hamare; har tukra toote.
  - Ho gaya jab: har taraf se shahi aur darawna, gore nahi, Raja jaisa na lage; 60 pieces tak.
  - Check: tasveer saamne, peeche, pehlu se; test (tukray). Pehle: kuch nahi
  - Files: `mummy-king-shape.js` (nayi)
- [ ] **10. Pehla form.** Kya: dhansti ret, pakarti pattiyan, scarab, jaagte boot; jadoo ke jawab; boss patti.
  - Ho gaya jab: bina ishare koi chot nahi; koi aik jadoo kaafi nahi; mouse se jeeta ja sake.
  - Check: `tests/mummy-king.test.js` aur bot test; browser; FPS. Pehle: 6, 9
  - Files: `mummy-king-boss.js`, `mummy-king-magic.js` (nayi), `region-mummy-king.js`
- [ ] **11. Doosra form aur scenes.** Kya: entrance (aankhein khulti hain, boot sar ghumate hain), ret ka sutoon, sehan, toofan, saaya, grehan, aakhri waar.
  - Ho gaya jab: toofan mein bhi saaya saaf dikhe; chamak 3 fi second se kam; entrance chhoda ja sake.
  - Check: tests; dono view ki tasveerein; poori larai mein FPS 35+ (hadaf 42). Pehle: 10
  - Files: `mummy-king-boss.js`, `mummy-king-magic.js`, `mummy-king-shape.js`

**Checkpoint 3:** aap larai khelen: Raja se alag hai? Insaf wali hai?

## Phase 3: Jorna
- [ ] **12. Kahani, pehli baarish, inaam.** Kya: quest ke qadam, 3 lens, 2 raaz, baarish aur phool, sunehra scarab, kitaab se dobara larai.
  - Ho gaya jab: Orin se baarish tak poora; reload ke baad wahin se; akela bhi chale.
  - Check: quest test; browser mein poori kahani; saare tests, build, FPS, docs. Pehle: 3, 4, 5, 7, 8, 11
  - Files: `region-mummy-king.js` (quest, alfaz, raaz), `desert-camp.js`, `pyramid.js`, `desert-sand.js` (baarish, phool)

## Doosron ke saath sanjhi files
Aik waqt mein aik hi agent chhere, ya main jorun: `ground.js`, `land.js`, `meadow.js`, `forest.js`, `paths.js`, `plants.js`, `paint.js`, `weather.js`, `storm-strikes.js`, `effects.js`, `player.js`, `view.js`, `creatures.js`, `creature-shapes.js`, `foes.js`, `people-looks.js`.
`raja.bin` sirf parhi jati hai, badli nahi jati.

## Khatre
- **Camera andar:** tang jagah mein chehre se chipak sakta hai; is liye kaam 2 pehle.
- **Raftaar:** pyramid ke pieces, toofan aur larai aik saath bhari hain; FPS har kaam par.
- **Paani ki list:** naya chashma `PONDS` mein ghalat jagah dala to darya aur purane tests toot sakte hain.
- **Jungle ka kinara:** sahra maghribi jangal ke janoobi hisse par charhta hai; wahan ke darakht kam honge.
- **Webcam:** main sirf nakli haath se test kar sakta hoon; asli haath se aap.

## "Shuru karo" ka matlab haan hoga
- is spec aur plan par, aur is module ke commits par
- **Shamil nahi:** koi download, koi install, aur push
