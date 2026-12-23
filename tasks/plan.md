# Plan: Zinda larki (V2, hissa 13)

Source spec: `SPEC-living-girl.md`.

**Tarteeb:** kapron ka masla → harkatein aur chaal → chari → roshni aur icons → aakhri checks. Sab se bara khatra (jism ka kapron se nikalna) sab se pehle.

## Phase 1: Kapre aur jism
- [ ] **1. Jism kabhi bahar na nikle.** Pehle test jo har harkat ke darjanon lamhon mein taang, joota, baazu aur baal dhoondta hai (aaj wo fail hoga), phir chogay ki roktham rings ke beech bhi; kinara kone na banaye. Check: 0 nuqta bahar: chalna, daurna, side, ulta, dhalan, urna, jharoo, toofan, girna. Files: `girl-clothes.js`, `girl.js`, tests. Pehle: koi nahi
- [ ] **2. Naye kapre aur theek jism.** Fold, halka andar ka skirt, collar, latakti patti, sunehri kaam, cape ka clasp; pajama; gardan aur kandhon mein koi khali jagah nahi. Check: samne, side, peeche aur neeche se tasveer; wahi larki lage. Files: `girl-clothes.js`, `girl.js`, tests. Pehle: 1
- [ ] **3. Geele aur barfeele kapre.** Baarish mein aahista gehre aur bhari, barf mein topi aur kandhon par safedi jo daurne se jhare. Files: `girl-clothes.js`, `paint.js`, tests. Pehle: 2

**Checkpoint A:** 300 tasveeron mein jism bahar nahi; purani aur nayi raftaar. Kaam nahi rukega.

## Phase 2: Chaal aur harkatein
- [ ] **4. Harkaton ka pack.** `Universal Animation Library[Standard].zip` download (15 MB, project se bahar), andar ki harkaton ki list, kaam ki harkatein `girl.glb` mein (1 MB tak izafa), license file. Jo na mile wo code se. Check: purani 5 harkatein waisi hi. Files: `girl.glb`, `LICENSE.txt`, tests. Pehle: koi nahi
- [ ] **5. Chaar raftaarein.** `C` aahista (1.6 m/s), `WASD` 6, `Shift` 11, 1.5 s baad 14: aage jhukna, hawa ki lakeerein, dhool ya chheente. Check: paon na phislein; button ka jawab foran. Files: `player.js`, `girl.js`, `hint.js`, tests. Pehle: 1, 4
- [ ] **6. Khari hui bhi zinda.** Saans, wazan badalna, idhar udhar dekhna, topi, baal; palkein aur muskurahat. Mor par jhukna, rukte hue phisalna, utar kar ghutne morna. Check: kisi bhi button par foran khatam. Files: `girl-moves.js` (nayi), `girl.js`, `face.js`, tests. Pehle: 5
- [ ] **7. Dunya ko jawab.** Toofan mein topi pakarna, baarish mein upar dekhna, barf mein baazu malna, tote ko dekhna, dhamake se munh morna, gehre pani mein baazu uthana. Files: `girl-moves.js`, `main.js`, tests. Pehle: 6

## Phase 3: Chari
- [ ] **8. Chari haath mein.** Dono view, ungliyan us ke gird; webcam ke haath ki jagah aur ghumao; paanch jadoo nok se, har aik ki apni harkat; girte aur urte hue bhi haath mein. Check: jadoo ka asar, pahunch aur waqt wahi. Files: `wand.js` (nayi), `hand-model.js`, `girl.js`, `spells.js`, tests. Pehle: 1
- [ ] **9. Slash par chari hat jaye.** `6` ya chutki par 0.2 s mein chingariyan, khali haath, slash ke baad wapas. Check: slash ke saare purane tests bina badle pass. Files: `wand.js`, `hand-model.js`, `main.js`, tests. Pehle: 8

**Checkpoint B:** har jadoo dono view mein, tasveerein aur raftaar. Kaam nahi rukega.

## Phase 4: Roshni, icons aur aakhir
- [ ] **10. Zinda roshni.** Nok par ya ungli par: sholay, bijli, ghere, hawa, pattay, sunehri zarre; haath hilane par lakeer; jadoo tayyar na ho to madham, raat ko tez. Files: `tip-glow.js` (nayi), `hand-model.js`, `girl.js`, tests. Pehle: 9
- [ ] **11. Chhe naye icons.** Roshni aur saaye ke saath; chuna hua hilta hai, tayyar hone par chamak. Check: 40 pixel par aasman, barf aur raat ke upar pehchane jayen. Files: `icons.js`, `style.css`, `menu.js`, tests. Pehle: koi nahi
- [ ] **12. Raftaar aur docs.** 1080p, camera ke saath, third person: bagh aur jungle 45+; 1 MB tak izafa; build sirf localhost se baat kare; `SPEC.md` aur naqsha update. Pehle: sab

**Checkpoint C:** aap khelen: kapre theek hain? Chari aur slash asli webcam se aaram se chalte hain? Larki zinda lagti hai?

Har kaam mein: pehle test, phir code, saare 539 purane tests aur build, tasveer, alag commit. Push nahi.

## Khatre
- **Kapre:** kaam 1 mein poori tarah na ruke to jo taang chogay ke andar hai use draw hi nahi karunga.
- **Pack:** andar kya hai, page nahi batata. Is liye harkatein code se banane ka rasta tayyar hai.
- **Jungle ki raftaar** abhi 45–47 hai, yani hadd par. Roshni aur kapre kam draw calls mein rahenge; hadd toote to pehle inhein halka karunga.
- **Webcam:** main sirf record kiye hue haath se test kar sakta hoon, asli haath aap ko aazmana hoga.
