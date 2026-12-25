# Plan: Goblin King aur us ki fauj (V3, hissa 27, `goblin-king`)

Source spec: `SPEC-goblin-king.md` (proposed). `region-kit` maan kar chalte hain; jab tak na bane, hissa akela test maidan mein chale.

**Tarteeb:** pehle mushkil cheez (60+ goblin ki raftaar) → phir larai → sheher aur Raja saath saath → aakhir mein jorna. Har kaam mein:
pehle test, phir code, saare tests aur build, tasveer, alag commit.

## Phase 0: Bunyad
- [ ] **1. 72 goblin ka imtihan.** Kya: code se 3 qisam ke jism, haddiyon ki tasveer, ek qisam ek `InstancedMesh`.
  Done: 72 goblin bhaagte aur cheer karte dikhen, 9 draw calls. Check: test (triangle aur call ki hadd); browser mein dono view;
  FPS 1080p camera ke saath 45+. Depends: koi nahi. Files: `goblin-shapes.js`, `goblin-view.js`, `main.js`, `tests/goblin-shapes.test.js`

**Checkpoint 1:** 45 FPS na mile to 48 goblin, 150 triangle door wale; phir bhi na mile to ruk kar aap se poochunga. Goblin ki tasveer aap dekhen.

## Phase 1: Fauj aur larai
- [ ] **2. Bheer ke qanoon.** Kya: ghoomna, drum, bhaagna; 8 sochte, 2 hamla karte; urna, girna, chakkar; koi nahi marta.
  Done: spec ki hadden poori hon. Check: test (2 ms se kam, chot se koi goblin gayab na ho). Depends: 1. Files: `goblin-crowd.js`, `tests/goblin-crowd.test.js`
- [ ] **3. Das jadoo goblin par.** Kya: har goblin ka chhota `.foe`; har jadoo ka apna asar. Done: table ke mutabiq.
  Check: har jadoo ka test; browser mein storm, telekinesis, ice; FPS 35+. Depends: 2.
  Files: `goblin-foes.js`, `goblin-crowd.js`, `goblin-view.js`, `main.js`, `tests/goblin-foes.test.js`
- [ ] **4. Teen qisam ke hamle.** Kya: ladle ka waar, barrel ka lurakna, drummer ki himmat; ishare. Done: bina ishare koi chot nahi.
  Check: har hamle ka test; browser. Depends: 3. Files: `goblin-crowd.js`, `combat.js`, `goblin-view.js`, `tests/goblin-attacks.test.js`

## Phase 2: Sheher aur Raja (4 ke baad alag alag ho sakte hain)
- [ ] **5. Clatterburg.** Kya: hamwar zameen, deewar, burj, market, 2 catapult, drum, jhande, door se shakal.
  Done: toot-ta aur heal hota hai, goblin deewar mein se na guzrein. Check: browser din/raat, dono view; calm 45+ FPS, 60 draw calls tak.
  Depends: 1, region-kit. Files: `goblin-town.js`, `goblin-places.js`, `ground.js`, `building-parts.js`, `tests/goblin-town.test.js`
- [ ] **6. King aur Royal Contraption.** Kya: jism (`raja.bin`), 220 tukron tak ki gaari, pehle form ke 4 hamle.
  Done: har tukra gir kar apna hamla kamzor kare. Check: test har hamle ka aur 10 jadoo ka; khali maidan mein browser; 35+ FPS.
  Depends: 4. Files: `goblin-king.js`, `goblin-king-shape.js`, `goblin-king-boss.js`, `tests/goblin-king.test.js`
- [ ] **7. Doosra form aur aakhri waar.** Kya: stilts wala lamba King, stomp aur kabaar ki barish, aata-boriyon mein girna, taj ka lurakna,
  drum ek ek kar ke chup, sawal "Queen?". Done: mouse se jeeta ja sake. Check: test, chamak ki hadd, tasveerein. Depends: 6.
  Files: `goblin-king.js`, `goblin-king-shape.js`, `goblin-king-boss.js`, `goblin-king-scenes.js`, `tests/goblin-king.test.js`
- [ ] **8. Quest "Give it back" aur 2 raaz.** Kya: Nell, Snib, 3 cheezein, 3 drum, darwaza, gumshuda kamra, naachne wala drum.
  Done: poori quest, reload ke baad wahin se. Check: test aur browser. Depends: 5.
  Files: `goblin-story.js`, `quests.js`, `story.js`, `secrets.js`, `tests/goblin-story.test.js`

## Phase 3: Jorna
- [ ] **9. King market ke peeche.** Kya: entrance (jhande, deewar girna, titles), larai, haar kar dobara, kitaab se dobara.
  Done: quest se jeet tak. Check: browser mouse aur nakli haath; larai mein 35+ FPS. Depends: 7, 8, region-kit.
  Files: `goblin-story.js`, `goblin-king-boss.js`, `main.js`, `save.js`, `quest-pages.js`
- [ ] **10. Jeet ke baad goblin.** Kya: baazar, kaam, safai, deewar ki marammat, khatre par chhupna, King bath mein.
  Done: reload ke baad bhi. Check: test aur browser. Depends: 9. Files: `goblin-crowd.js`, `goblin-story.js`, `tests/goblin-after.test.js`
- [ ] **11. Market ka inaam.** Kya: wand ki roshni, topi aur broom ke naye rang, broom ka drum (band ho sakta hai).
  Done: chuna hua rang reload ke baad rahe. Check: test aur browser. Depends: 10.
  Files: `goblin-story.js`, `quest-game.js`, `girl-clothes.js`, `broom.js`, `tests/goblin-reward.test.js`
- [ ] **12. Sab aik saath.** Poori kahani browser mein, saare tests, build, raftaar (sheher ke andar, larai, aur baqi duniya pehle
  jaisi), sirf localhost, docs. Depends: 11. Files: `SPEC-goblin-king.md`, `tasks/todo.md`

**Checkpoint 2 (4 ke baad):** kya bheer ko urana mazedaar hai, aur 35+ FPS?
**Checkpoint 3 (aakhir):** aap khelen: mazahiya aur jangli hai, zalim nahi? King insaf wala hai? Webcam se ishare chalte hain?

## Dusron ke saath saanjhi files (aik waqt mein aik agent)
- `main.js`, `quests.js`, `story.js`, `secrets.js`, `save.js`, `quest-pages.js`, `quest-game.js`: har region
- `ground.js` (hamwar gol jagah), `combat.js`, `building-parts.js`, `broom.js`, `girl-clothes.js`, `tasks/todo.md`
- `parrot-view.js` ka haddi wala shader sirf import hoga; agar `moved` export karna pare to woh aik line ki tabdeeli hai
- `region-kit` ka code: load karna, boss ke forms, aakhri waar, saved state

## Khatre
- **Raftaar:** 72 goblin plus tootta sheher plus King. Is liye kaam 1 pehla hai; hadden test mein hain.
- **Jadoo aur bheer:** har jadoo `structures` par chalta hai; is liye sirf 30 m ke andar wale goblin us list mein.
- **Code se bane goblin** pyare na lagein to behtar shakal par aap se poochunga.
- **region-kit** late ho to flat zameen aur boss ka hissa asthayi tor par yahan banega, baad mein hataya jayega.
- **Webcam:** sirf nakli haath se test ho sakta hai.

## "Shuru karo" ka matlab haan hoga
- yeh spec aur plan; spec ke 3 sawalon ke mashware
- **Is mein shamil nahi:** koi download, aur push
