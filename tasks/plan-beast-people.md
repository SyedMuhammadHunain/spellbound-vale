# Plan: Beast people, junoobi pahariyan (module 27 ka hissa)

Source spec: `SPEC-beast-people.md`. Abhi kuch nahi banega jab tak aap spec aur plan par haan na kahen.

**Tarteeb:** pehle raftaar aur shakal azmana → phir jagah aur log → phir teen imtihan → aakhir mein jorna. Har kaam mein: pehle test, phir code, saare tests aur build, tasveer, alag commit.

**Pehle se chahiye:** `region-kit` (region load/unload, boss ke forms, patti, haar, kitaab se dobara). Kaam 1 se 6 is ke baghair ho sakte hain; kaam 7 se aage kit chahiye.

## Phase 0: Bunyad
- [ ] **1. Zameen ke teen farsh.** Kya: camp, fox grove aur Sun Court ke liye hamwar jagah, aur wahan ke darakht/patthar hatana. Ho gaya jab: teeno farsh 32 m chore aur seedhe, baqi duniya pehle jaisi. Check: test (farsh ki unchai, door ki jagahein na badlen), browser, FPS. Depends: koi nahi. Files: `beast-places.js` (nayi), `ground.js`, `forest.js`, `tests/beast-places.test.js`
- [ ] **2. Jism ki file.** Kya: computer par maujood CC0 mard aur aurat jism aur harkaton se `beast.bin` banana (converter dobara likhna paray ga, repo mein nahi mila). Ho gaya jab: 500 KB se kam, sab harkatein parhi jayen. Check: test. Depends: koi nahi. Files: `tools/make-beast.mjs` (nayi), `public/models/beast.bin`, `public/models/LICENSE.txt`, `tests/beast-file.test.js`
- [ ] **3. Teen shaklein.** Kya: Hesk, Sorrel, Odran ke sir, kaan, ayal, fur, dum, panje aur kapre, toot-ne wale tukron ke saath. Ho gaya jab: har taraf se tasveer, kuch aar paar na ho, dum hile, har ek 10,000 triangles se kam. Check: test, browser tasveer. Depends: 2. Files: `beast-shape.js`, `beast-heads.js` (nayi), `tests/beast-shape.test.js`

**Checkpoint 1:** aap teen tasveerein dekhen. Pasand na aayen to aage nahi barhenge. Saath mein raftaar: teeno ek saath khare, 45+ FPS.

## Phase 1: Basti
- [ ] **4. Imaratein.** Kya: gate, khaime, dholak, fox grove, sandstone mahal, teen maidan. Ho gaya jab: sab toote aur maidan imtihan se pehle theek ho; 900 pieces aur 70 draw calls se zyada na ho. Check: test, browser din/raat, FPS 45+. Depends: 1. Files: `beast-buildings.js` (nayi), `beast-places.js`, `tests/beast-buildings.test.js`
- [ ] **5. Log aur baatein.** Kya: Tuva aur baqi log, kaam, salaam, `E` se baat. Ho gaya jab: 8 se zyada qareeb na banen, khatarnaak jadoo se chhupen, chot na lage. Check: test, browser. Depends: 3, 4. Files: `beast-people.js`, `beast-story.js` (nayi), `beast-shape.js`, `tests/beast-people.test.js`
- [ ] **6. Do naye dushman.** Kya: stone ram aur dust whirler. Ho gaya jab: har hamle se pehle ishara, 10 jadoo ka apna asar, ek waqt mein 4 tak. Check: test, browser, larai mein 35+ FPS. Depends: koi nahi. Files: `creatures.js`, `creature-shapes.js`, `creature-forms.js`, `tests/beast-creatures.test.js`

## Phase 2: Teen imtihan
- [ ] **7. Hesk ka imtihan.** Kya: staff ke do waar, chhalang, howl; "You stood" par khatam. Ho gaya jab: mouse se jeeta ja sake, giri hui par waar na ho. Check: test har hamle ka, browser. Depends: 3, 4, region-kit. Files: `beast-wolf.js`, `beast-fights.js` (nayi), `tests/beast-wolf.test.js`
- [ ] **8. Sorrel ka imtihan.** Kya: 3 jhoote aks, jagah badalna, jhooti aag. Ho gaya jab: asli fox saaye aur dum se pehchana jaye; aks par waar patte ban kar bikhre. Check: test, browser dono view, FPS. Depends: 7. Files: `beast-fox.js` (nayi), `beast-fights.js`, `beast-shape.js`, `tests/beast-fox.test.js`
- [ ] **9. Odran, pehla form.** Kya: asool: sweep, ring, roar; 10 jadoo ka jawab; sunehri patti. Ho gaya jab: bina ishare koi chot nahi; koi ek jadoo akela na jeetay. Check: test, bot test (larai 2 se 4 minute). Depends: 7. Files: `lion.js` (nayi), `beast-fights.js`, `tests/lion.test.js`
- [ ] **10. Doosra form aur manazir.** Kya: paw blows, bari chhalang, roshni ke daire; aamad, aakhri waar, saari pahariyon se jawab. Ho gaya jab: zirah waqai toot kar gire, Odran zinda rahe, chamak ki hadd test mein. Check: test, browser, puri larai FPS 35+. Depends: 9. Files: `lion.js`, `beast-scenes.js` (nayi), `beast-fights.js`, `beast-shape.js`, `tests/lion.test.js`

**Checkpoint 2:** aap teeno imtihan alag alag khelen: mushkil magar insaf wale? Fox ki chaal samajh aati hai?

## Phase 3: Kahani aur jorna
- [ ] **11. Quest, raaz, inaam.** Kya: "Three who stand" ke qadam, banner, ribbons, teen aag, do raaz, Pride's Call. Ho gaya jab: reload ke baad paas kiye imtihan paas rahen; dost larai mein sirf ek baar aaye. Check: test, browser. Depends: 5, 6, 10. Files: `quests.js`, `story.js`, `secrets.js`, `beast-fights.js`, `tests/beast-quest.test.js`
- [ ] **12. Sab aik saath.** Kya: region ko game mein lagana, feast, dobara imtihan kitaab se, docs. Ho gaya jab: Edwin se Sun Drum tak mouse se aur haath ke ishare + bhaagne wali keys se poora. Check: saare tests, build, browser, FPS region 45+ aur larai 35+, sirf localhost. Depends: 11. Files: `main.js`, `quest-game.js`, `quest-pages.js`, `CAPABILITY-MAP-V3.md`

**Checkpoint 3 (aakhir):** aap khelen: basti zinda lagti hai? Sher ki dahaar yaad rehti hai?

## Doosron ke saath shared files
`ground.js`, `forest.js`, `creatures.js`, `creature-shapes.js`, `creature-forms.js`, `quests.js`, `story.js`, `secrets.js`, `main.js`, `quest-game.js`, `quest-pages.js`, `public/models/LICENSE.txt`, `CAPABILITY-MAP-V3.md`. Inhen chhoti, sirf jorne wali tabdeeli dein aur ek waqt mein ek agent.

## Khatre
- **Shakal:** code se bane janwar ke sir khilone jaise lag sakte hain. Is liye tasveer sab se pehle (kaam 3).
- **Raftaar:** region mein mahal, log aur fox ke aks bhari hain; bachat kam hai (Raja ki larai 42). Had na mile to log aur fur kam karenge.
- **Dhalwaan:** pahari tez hai; farsh ke kinare seerhiyan ya raasta chahiye ho sakta hai.
- **Webcam:** main sirf nakli haath se test kar sakta hoon; asli haath se aap check karenge.

## "Shuru karo" ka matlab haan hoga
- spec, yeh plan, aur `beast.bin` banane par (maujood CC0 files se)
- **Is mein shamil nahi:** koi download, aur push
