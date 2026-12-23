# Plan: Anime jadoo (V2, hissa 7)

Source spec: `SPEC-anime-magic.md`. Manzoor: 2026-12-23.

**Tarteeb:** brush stroke → dhamaka → aag → dhuan → bijli → zameen ka nishan → paani → aakhri checks

## Phase 1: Brush stroke, aag aur dhuan
- [ ] **1. Fireball naye strokes mein.** Ek material jo saare strokes banata hai (saaf kinare, 2–3 rang, phat kar khatam), aur us se fireball: safed beech, laptein, nokili dum. Check: strokes ki list apni hadd se na barhe; pehla fireball game na atkaye (35 ms). Files: `strokes.js` (naya), `effects.js`, `spells.js`, tests. Pehle: koi nahi
- [ ] **2. Dhamaka.** Safed sitara, phailta ring, teen rang ki aag, dhuan. Check: aag ~0.6 s, dhuan ~2.5 s; taqat aur fasla pehle jaise; screen poori safed na ho. Files: `strokes.js`, `effects.js`, `spells.js`, tests. Pehle: 1
- [ ] **3. Jalti cheezein.** Nokili laptein jo cheez par khari hon, hawa aur toofan mein jhukein; jalte cabin par oonchi laptein, chingariyan. Check: jalne ka waqt pehle jaisa. Files: `strokes.js`, `effects.js`, `spells.js`, tests. Pehle: 1
- [ ] **4. Dhuan har jagah.** Do rang ke mote gole: aag, gard, chimney aur toofan. Camera ke qareeb chote aur halke. Check: toofan aur jalta cabin pehle se sust nahi. Files: `strokes.js`, `effects.js`, `chimney-smoke.js`, `spells.js`, tests. Pehle: 2, 3

**Checkpoint A:** aag aur dhuan mukammal, camera ke saath FPS purane code ke muqable mein. Tasveerein aakhir mein dikhaunga, kaam nahi rukega.

## Phase 2: Bijli
- [ ] **5. Shaakhon wali bijli.** Har dafa alag, 5–9 shaakhein, 0.4 s mein 2–3 shaklein, aas paas ki 4 cheezon tak choti bijliyan. Check: 20 bijliyan sab alag; roshni ek second mein 3 dafa se zyada na chamke. Files: `lightning.js` (naya), `effects.js`, `spells.js`, tests. Pehle: 1
- [ ] **6. Zameen par nishan.** Kaala, shaakhon wala jala hua nishan jo zameen ki shakal par baithe; pehle neela chamke. Check: heal se mit jaye, 40 se zyada na hon, paani par na bane. Files: `lightning.js`, `spells.js`, `world.js`, tests. Pehle: 5
- [ ] **7. Paani.** Fireball par safed-neele chheente, bijli satah par daure. Check: jheel aur garden ke talab, dono. Files: `strokes.js`, `lightning.js`, `effects.js`, `spells.js`, tests. Pehle: 2, 5

**Checkpoint B:** fire, smoke, fireball, dhamake aur bijli mein koi purana gol dhabba baqi nahi. Hawa se, dono view mein, aur gaon mein bhi dekha hua.

## Phase 3: Aakhri checks
- [ ] **8. Raftaar aur docs.** Purana aur naya baari baari naapna, production build, bahar se koi file nahi, `SPEC.md` update. Pehle: sab

**Checkpoint C:** aap khelen: jadoo tez, nokila aur anime jaisa lagta hai?

Har kaam mein: pehle test, phir code, saare 301 purane tests aur build, alag commit. Push nahi.

## Khatre
- **Raftaar:** camera ke qareeb bara dhuan screen ka bohat hissa bharta hai. Is liye kaam 1 se hi naapunga; FPS ki hadd toote to aap se poochunga.
- **Andaz:** "anime jaisa" test se sabit nahi hota. Har kaam ke baad tasveerein dekh kar rang aur shakal theek karunga.
- **Meri temporary jagah:** 5.6 GB bhari hui hai. Phir bhar gayi to tests ruk jayenge. 86 test-browser folders delete karne ki ijazat alag se chahiye.

## "Shuru karo" ka matlab haan hoga
- is plan aur `SPEC-anime-magic.md` par: bijli ka nishan heal tak rahega, toofan ka sirf dhuan naya hoga, kuch download nahi
- `tasks/plan.md` aur `tasks/todo.md` mein gaon wale plan ki jagah yeh plan rakhne par. Aap ke 11 khule checks nayi list ke neeche mehfooz rahenge.
- 86 folders delete karna is mein **shamil nahi**; us ke liye alag se "delete kar do" likhein.
