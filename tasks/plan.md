# Plan: Zinda aasman, jadoo ki kitaab, cute jadoogarni (V3, hisse 18 se 20)

Source specs: `SPEC-living-sky.md`, `SPEC-spell-book.md`, `SPEC-little-witch.md`. Aap ne 2026-12-24 ko haan keh di. Demon Rani ki larai ka plan baad mein banega; yahan sirf us ka door wala khaka hai.

**Tarteeb:** hissa 15–17 jorna → teen Opus agents aik saath, har aik apni copy mein → main sab jor kar check karunga. Har kaam mein: pehle test, phir code, saare tests aur build, tasveer, alag commit.

## Phase 0: Bunyad (main khud)
- [x] **1. Sheher aur zinda ghar jorna.** Dono ka code khud parhna; sheher ke gharon ko bhi zinda karna. Check: saare tests, build, tasveerein.
- [x] **2. Toofan aur naye jadoo jorna.** Dono ne 9 aik jaisi files badli hain, is liye aik aik kar ke. Check: saare tests; 20 waqt aur mausam; 9 jadoo dono view mein. Pehle: 1
- [x] **3. Raftaar.** Sheher mein paanch dhamake: 27–29 se 36–41 FPS ho gaye. Dhund aur sheher aik saath 45+. Na mile to aap se poochunga. Pehle: 2

**Checkpoint A:** aap naya sheher, ghar, toofan aur jadoo khelen. Agents ka kaam is ke liye nahi rukega.

## Phase 1A: Zinda aasman (agent 1)
- [ ] **4. Taare aur kehkashan.** 4 qisam ke taare, ghoomti kehkashan. Check: raat ki tasveer, raftaar. Files: `sky.js`. Pehle: 3
- [ ] **5. Rani ka khaka.** Hamesha paharon ke peeche: seengh, tairta diamond, kandhe, saans, sar ka murna. Jism pehle code se. Check: test ke chehra kabhi na khule; dunya ke kinare tak ur kar bhi utna hi door. Files: `far-shape.js` (nayi), `sky.js`. Pehle: 4
- [ ] **6. Tootte taare aur meteors.** Waqt aur raasta test mein; roshni zameen aur jheel par. Files: `sky-events.js` (nayi), `strokes.js`. Pehle: 4
- [ ] **7. Indradhanush aur rangeen roshniyan.** Barish ke baad din mein, barf ke baad saaf raat mein; jadoo par lehrayen. Pehle: 6
- [ ] **8. Subah, din, dhund, toofan.** Kirnein, os, badalon ke saaye, barf ki chamak, sooraj ka halqa. Files: `ground-shader.js`, `plants.js`, `sky.js`. Pehle: 4
- [ ] **9. Jugnu, lantern, chamakte phool.** Larki ko jawab dein. Files: `fireflies.js`, `sky-lanterns.js` (nayi). Check: 20 mix, koi do aik jaise nahi. Pehle: 8

## Phase 1B: Jadoo ki kitaab (agent 2)
- [x] **10. English aur settings.** Saare lafz `words.js` mein, `settings.js` yaad rakhe; screen se models ke naam hatein, `LICENSE.txt` poori rahe. Check: koi Roman Urdu lafz na bache. Pehle: 3
- [x] **11. Kitaab.** Khulna, panne palatna, 4 panne, `Esc`, ruki hui dunya. Check: sirf keyboard se bhi poori chale. Files: `book.js` (nayi), `main.js`, `index.html`. Pehle: 10
- [x] **12. 9 naye icons aur khel ki screen.** Parchment aur sunehra andaz, chuna hua zinda. Check: barf, din aur raat par saaf. Files: `icons.js`, `menu.js`, `style.css`. Pehle: 10

## Phase 1C: Cute jadoogarni aur models (agent 3)
- [x] **13. Models ki talash.** Jadoogarni aur Demon Rani, aur kitaab ke packs; naam, source, license, size. **Yahan aap ki download wali "hn" chahiye.** Kisi ka intezar nahi, Phase 0 ke saath shuru.
- [x] **14. Wand.** Bal khati lakri, sunehri bail, rang badalta crystal, dono view. Files: `wand.js`. Pehle: 3
- [ ] **15. Tasveerein game ke andar.** Jadoogarni ke 2–3 (abhi wali nayi shakal mein bhi) aur Rani ke 2–3. **Yahan aap chunenge.** Pehle: 13
- [ ] **16. Nayi jadoogarni.** Jism, kapre, topi, jhaaru, haath, aankhon ki oonchai. Check: kuch aar paar na nikle; raftaar aur jadoo wahi. Files: `girl.js`, `girl-clothes.js`, `girl-moves.js`. Pehle: 15
- [ ] **17. Reactions.** 8 taasurat aur 9 reactions; koi bhi key foran roke. Files: `reactions.js` (nayi), `face.js`. Pehle: 16

## Phase 2: Jorna (main khud)
- [ ] **18. Chuna hua Rani model khake mein.** Halka roop, wohi seengh aur diamond. Pehle: 5, 15
- [ ] **19. Sab aik saath.** Aasman → kitaab → jadoogarni; saare tests, build, 1080p par dono view, sirf localhost, docs update. Pehle: sab

**Checkpoint B:** aap khelen: har mausam par rukne ka dil karta hai? Rani door se darati hai? Kitaab asli lagti hai? Jadoogarni bohat cute hai?

## Khatre
- **Models:** itne achay aur muft shayad na milein. Tab jadoogarni abhi wali larki se banegi, aur Rani ka door wala jism code se.
- **Taasurat:** abhi ke chehre mein sirf palak, munh aur muskurahat hai. Baqi banana 16 aur 17 ka sab se mushkil hissa hai.
- **Raftaar:** sheher, dhund, naya aasman aur Rani aik saath. 45 se neeche jaye to pehle door ki cheezein sada karunga, phir aap se poochunga.
- **Takrao:** teenon agents `main.js` chhuenge, is liye wahan kam se kam likhenge.

## "Shuru karo" ka matlab haan hoga
- is plan, V3 ke naqshe aur specs, 3 naye Opus agents, aur specs aur plan ke commit par
- `tasks/plan.md` aur `tasks/todo.md` mein hissa 14 ke bane hue plan ki jagah yeh rakhne par; aap ke khule checks mehfooz rahenge
- **Is mein shamil nahi:** koi download, model ka chunao, aur push. In par alag se poochunga.
