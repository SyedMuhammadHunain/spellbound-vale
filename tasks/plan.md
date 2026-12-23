# Plan: Waqt aur mausam (V2, hissa 9)

Source spec: `SPEC-day-weather.md`.

**Tarteeb:** waqt ka hisaab → aasman aur roshni → khirkiyan aur raat ka jadoo → baarish → aag → barf → khud badalta mausam → aakhri checks

## Phase 1: Subah, din, shaam, raat
- [ ] **1. Waqt chalta hai.** 12 minute ka din; sooraj nikle, chale, doobe; aasman, roshni, dhund aur baadal ke rang badlein; `T` se agla waqt 4 second mein. Check: koi jhatka nahi; saaf din bilkul aaj jaisa; saaye kaanpein nahi. Files: `day.js` (naya), `sky.js`, `world.js`, `main.js`, `index.html`, tests. Pehle: koi nahi
- [ ] **2. Raat.** Bara chaand, taare, neeli chaandni saayon ke saath. Check: 60 m door ghar aur darakht pehchane jayen; paani par chaand ki chamak; jamni slash raat mein bhi saaf. Files: `sky.js`, `day.js`, `water.js`, tests. Pehle: 1
- [ ] **3. Roshan khirkiyan, raat ka jadoo.** Shaam se subah tak sab gharon aur towers ki khirkiyan garam peeli; tooti ya jali khirki bujh jaye. Urta fireball aur bari aag zameen roshan karein. Check: sote aur jaage gharon mein aik jaisi; roshni ek second mein 3 dafa se zyada na chamke. Files: `buildings.js`, `foliage.js`, `debris.js`, `effects.js`, `spells.js`, tests. Pehle: 2

**Checkpoint A:** charon waqt, dono view mein, gaon, jheel, jungle aur hawa se dekhe hue. FPS purane code ke muqable mein. Kaam nahi rukega.

## Phase 2: Baarish aur barf
- [ ] **4. Baarish.** Tirchi tez lakeerein, zameen par choti chhalkein, paani par lehrein, surmayi aasman, geeli chamakti zameen; `G` se agla mausam. Check: chhat ke neeche camera ke qareeb na gire; pehli baarish 35 ms se zyada na atkaye; 5 FPS se zyada na ghate. Files: `weather.js` (naya), `day.js`, `paint.js`, `water.js`, `main.js`, tests. Pehle: 1
- [ ] **5. Baarish mein aag.** Kam phaile, taqreeban ek tihai waqt mein bujhe; jo jal gaya jala rahe, baqi bach jaye. Check: jalta cabin aadha bach jaye; saaf mausam mein aag bilkul pehle jaisi. Files: `debris.js`, `world.js`, `main.js`, tests. Pehle: 4
- [ ] **6. Barf.** Urte gaale; 30 s mein zameen, ghaas, chhatein aur darakht upar se safed; saaf hone par 60 s mein pighle; aag aur fireball ki jagah foran pighle. Check: larki, haath aur jhaaru safed na hon; gaalon aur zameen par jadoo saaf nazar aaye. Files: `weather.js`, `paint.js`, `plants.js`, `foliage.js`, `meadow.js`, tests. Pehle: 4
- [ ] **7. Mausam khud badle.** Saaf 3–6 minute, baarish ya barf 1.5–3; `G` ke baad kam se kam 3 minute wahi; neeche line mein naam ("Raat", "Barf"); shuru ke page par dono buttons. Check: 12 ke 12 mel button se aur khud bhi. Files: `day.js`, `hint.js`, `main.js`, `index.html`, tests. Pehle: 3, 6

**Checkpoint B:** 12 mel ki tasveerein; slash, fireball aur bijli raat mein aur barf par dekhe hue.

## Phase 3: Aakhri checks
- [ ] **8. Raftaar aur docs.** Purana aur naya baari baari, 1080p camera ke saath; production build sirf localhost se baat kare; `SPEC.md` aur `CAPABILITY-MAP.md` update. Pehle: sab

**Checkpoint C:** aap khelen: har waqt aur mausam khoobsurat aur anime jaisa hai? Raat mein khelna aasan hai?

Har kaam mein: pehle test, phir code, saare 343 purane tests aur build, alag commit. Koi download nahi. Push nahi.

## Khatre
- **Raftaar:** barf aur geelapan har cheez ke rang mein judta hai. Isliye kaam 4 aur 6 mein foran naapunga; hadd (5 FPS) toote to pehle halka karunga, phir bhi na bane to aap se poochunga. Theek naapne ke liye behtar hai ke game ki doosri tab band ho.
- **Sooraj ka chalna:** saaye kaanp sakte hain, isliye sooraj chote qadmon mein chalega.
- **Purana test:** girte tukron wala physics test kabhi kabhi khud girta hai (1–3 mm). Sirf wohi gire to dobara chala kar dekhunga aur aakhir mein bataunga.

## "Shuru karo" ka matlab haan hoga
- is plan aur `SPEC-day-weather.md` par, us ke "Decided without asking" samet
- `tasks/plan.md` aur `tasks/todo.md` mein UI wale (mukammal) plan ki jagah yeh plan rakhne par. Aap ke 13 khule checks nayi list ke neeche mehfooz rahenge.
- UI ke 9 commits ka **push is mein shamil nahi**; us ke liye alag se "push krdo" likhein.
