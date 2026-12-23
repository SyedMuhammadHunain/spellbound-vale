# Plan: Gaon (V2, hissa 6)

Source spec: `SPEC-villages.md`. Manzoor: 2026-12-23.

**Tarteeb:** ek soti hui imarat → tez jaagna → khet → jheel → jungle → pahari → qila → pagdandiyan → aakhri checks

## Phase 1: Buniyad aur pehla gaon
- [ ] **1. Ek ghar jo sota aur jaagta hai.** Aaj wala ghar khet ki jagah par: door se ek sasti copy, qareeb aane ya jadoo lagne par asli tukre. Zameen hamwar, darakht aur ghaas door. Check: jaag kar aur heal ho kar har tukra apni jagah; garden pehle jaisa. Files: `sleepers.js` (naya, `forest.js` se nikla), `forest-view.js`, `villages.js` (naya), `ground.js`, tests. Pehle: koi nahi
- [ ] **2. Baghair jhatke ke jaagna.** Ek tasveer mein ek hi imarat jaage, aur 40 m/s par waqt se pehle. Check: 8 gharon mein se tez uraan, deewar paar na ho, koi tasveer 35 ms se lambi nahi. Files: `sleepers.js`, `physics.js`, tests. Pehle: 1
- [ ] **3. Khet ki imaratein.** Deewar, shehteer, chhat, chimney ke hisse, aur un se kisan ke ghar, barn, chakki ka shed, stall: 7 imaratein. Check: har imarat 10 s khud khari rahe, neeche se kaato to gire. Files: `building-parts.js` (naya), `buildings.js`, `villages.js`, tests. Pehle: 1
- [ ] **4. Khet ki cheezein.** Kunwan, baar, bhoosa, gaari, chhota khet. Lakri jale, bhoosa sab se tez, pathar sirf kala ho. Check: chhe jadoo har cheez par. Files: `things.js` (naya), `villages.js`, `debris.js`, `spells.js`, tests. Pehle: 3

**Checkpoint A:** khet mukammal, camera ke saath FPS naapa hua. Tasveerein aap ko dikhaunga, lekin kaam nahi rukega.

## Phase 2: Baqi chaar jagahein
- [ ] **5. Jheel ka gaon.** Pani mein taangon par ghar, jetty, 4 kashtiyan jo hilti hain: 6 imaratein. Check: taangein kaato to ghar jheel mein gire, lakri taire; jetty par chal sakein. Files: `buildings.js`, `things.js`, `villages.js`, `debris.js`, tests. Pehle: 4
- [ ] **6. Jungle ka gaon.** Ghane jungle mein khuli jagah, lakri ke cabin, oonchi machaan, lalteinein: 5 imaratein. Check: cabin poora jal jaye. Files: `buildings.js`, `things.js`, `villages.js`, `ground.js`, tests. Pehle: 4
- [ ] **7. Pahari gaon.** Ghoomti pawan chakki, pathar ke ghar, chapel, chimney se dhuan: 5 imaratein. Check: chakki tootay to par ruk jayen, chimney tootay to dhuan band. Files: `buildings.js`, `villages.js`, `debris.js`, `world.js`, tests. Pehle: 4
- [ ] **8. Purana qila.** Toote towers, gate, baghair chhat ka hall, giri deewarein: 5 imaratein. Check: toota hua bhi khud khara rahe. Files: `buildings.js`, `things.js`, `villages.js`, tests. Pehle: 4

**Checkpoint B:** 28 imaratein, 12 qismein, koi do ek jaisi nahi. Har gaon 150 m se apni shakal se pehchana jaye.

## Phase 3: Jorna aur aakhri checks
- [ ] **9. Pagdandiyan.** Garden se har gaon tak aur gharon ke beech; un par ghaas aur darakht nahi. Files: `ground.js`, `land.js`, `meadow.js`, `forest.js`, tests. Pehle: 5–8
- [ ] **10. Aakhri checks aur docs.** FPS har gaon mein, aur imarat girte waqt garden ke muqable mein. Bahar se koi file nahi, production build, `SPEC.md` update. Pehle: sab

**Checkpoint C:** aap khelen: gaon khoobsurat hain? Todne mein maza hai?

Har kaam mein: pehle test, phir code, saare 270 purane tests aur build, alag commit. Push nahi.

## Khatre
- **Raftaar:** tooti hui imarat phir soti nahi. Poora gaon tod dein to 1000 se zyada tukre jaagte rahenge. Is liye thehre hue malbe ka kharcha kaam 4 mein hi naapunga; FPS ki hadd toote to aap se poochunga.
- **Khara rehna:** taangon wale ghar aur toote towers khud gir sakte hain. Is liye har qism par 10 s ka test hai.

## "Shuru karo" ka matlab haan hoga
- is plan aur `SPEC-villages.md` par: gharon ke andar nahi ja sakte, aur gaon khali honge
- `tasks/plan.md` aur `tasks/todo.md` mein urne wale plan ki jagah yeh plan rakhne par. Aap ke khel kar dekhne wale khule checks (9 purane aur urne wala) nayi list ke neeche mehfooz rahenge.
