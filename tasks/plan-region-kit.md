# Plan: region-kit (sab regions aur bosses ki bunyad)

Source spec: `SPEC-region-kit.md`. Har kaam mein: pehle test, phir code, saare tests aur build, tasveer, alag commit.

## Baqi 7 hisse kab shuru ho sakte hain

- **Jagah, creatures ka rasta, quest, kahani:** kaam **1, 2, 3** ke baad. Sirf yehi rukawat hai.
- **Boss:** us ka data kaam 1 ke qaide par likha ja sakta hai; game mein larne ke liye kaam **4, 5** chahiye.
- Naye creatures ko kaam 7, bare jism aur fauj ko 8, naye model ko 6 chahiye. Yeh saath saath bante rahenge.

## Kaam

**1. Qaida aur list.** Region aur boss ke data ka qaida (`checkRegion`, `checkBoss`), kahani ki tarteeb, hamwar zameen, zameen ka rang aur darakhton se khali jagah region ki file se.
- Is mein bhi: teelay, ghaas ka hissa, talab aur sookha daira (Mummy King), hawa mein farsh (Goddess, Rani).
- Ho gaya jab: aik test region ki zameen hamwar aur khali ho; baqi dunya bilkul pehle jaisi.
- Check: test (ghalat data radd ho; purani oonchaiyan wahi), browser tasveer. Pehle: kuch nahi.
- Files: `region-list.js` (nayi), `region-test.js` (nayi), `ground.js`, `forest.js`, `land.js`

**2. Quests aur save.** Quests region files se; `beat` wala qadam; pichhla bana hua quest khule to agla; save mein `bosses`.
- Is mein bhi: boss ka pohancha hua `form` save ho; "chhe boss gire" wali shart.
- Ho gaya jab: aaj ka save poora load ho aur quest 7 khule; "Start the story again" sab naya kare.
- Check: test (aaj ke save ka namoona), browser mein reload. Pehle: 1
- Files: `quests.js`, `story.js`, `save.js`, `quest-game.js`, `quest-pages.js`

**3. Region ka aana jaana.** Paas aane par `import()`, thora thora bana, door jane par sab hataya; `kit` object.
- Ho gaya jab: 5 dafa aane jane ke baad ginti (structures, scene, geometry) wahi ho; 40 m/s par bhi pehle tayyar.
- Check: test; browser mein tez urr kar; FPS aur sab se lambi picture (33 ms se kam). Pehle: 1
- Files: `region-loader.js` (nayi), `sleepers.js`, `world.js`, `village-view.js`, `main.js` (`forest-view.js` ko sirf zaroorat par)

**Checkpoint A (1–3 ke baad):** aap test region dekhen aur haan kahen; phir 7 hisson ke jagah wale kaam shuru.

**4. Boss ke qaide.** Forms, lagataar 3 tak larai, madadgar, hamlon ki baari, ishara, seekhna, aakhri waar ka waqt, teen haar ke baad narmi. Bina drawing.
- Ho gaya jab: 3 form wala test boss test mein jeeta aur hara ja sake; patti par har form ka nishan.
- Check: test (har hamle se pehle ishara; 10 jadoo; form chhoot na sake); Raja ke test bina badle pass. Pehle: 1
- Files: `boss.js` (nayi), `boss-bar.js`, `words.js`

**5. Boss dunya mein, hawa mein bhi.** Entrance (koi bhi key chhor de), aakhri waar, haar ka record, kitaab se dobara, inaam; arena ka `floorAt`, `endsBelow`, `ceiling`, `standAt`.
- Is mein bhi: form ke beech maidan badalna, aasman wali larai (jhaaru se na girna), imarat mein urna band, apna ant, boss zinda rahe.
- Ho gaya jab: test boss zameen par aur hawa mein shuru se inaam tak chale.
- Check: test, browser (mouse se), tasveer. Pehle: 2, 3, 4
- Files: `boss-world.js` (nayi), `combat.js`, `flight.js`, `player.js`, `quest-pages.js`

**6. Aik model loader.** `raja.bin` wala format har jism ke liye; glb se file banane ka tool (sirf computer par maujood free packs).
- Ho gaya jab: tool se bana jism chale, rang badlen, aik tukra toote; `raja.bin` isi reader se parha jaye.
- Check: test, browser tasveer. Pehle: kuch nahi.
- Files: `actor.js` (nayi), `tools/make-actor.js` (nayi), `public/models/LICENSE.txt`

**7. Naye creatures aur groh.** Har region apni qisam file se jora; soye hue groh `dark-groups.js` ki tarah.
- Ho gaya jab: aik test qisam jaage, lare, sab 10 jadoo ka asar ho; purane 4 creatures aur andhera jangal waise hi.
- Check: test (purane creatures, knight, dark-groups), browser. Pehle: 3
- Files: `creatures.js`, `creature-shapes.js`, `foes.js`, `groups.js` (nayi)

**8. Bare jism aur fauj.** Giant ki `reach` aur kamzor jagahein, camera peeche, chalte jism par khari rahe; 60 tak sipahi, un mein se 8 asli.
- Ho gaya jab: 35 m ke test giant par har jadoo lage; fauj ke saath 35+ FPS.
- Check: test, browser, FPS. Pehle: 5, 7
- Files: `army.js` (nayi), `foes.js`, `boss-world.js`, `view.js`, `player.js`

**9. Raftaar ke purane masle.** Pehle naapna (ghane darakhton mein lagatar aag, Raja ki larai), phir toote tukron ki hadd 120 aur larai se pehle tayyari.
- Ho gaya jab: dono jagah koi second 30 se neeche na ho; heal sab wapas laye.
- Check: FPS pehle aur baad (khamosh computer), test. Pehle: kuch nahi (jaldi ho sakta hai)
- Files: `loose-limit.js` (nayi), `main.js`, `physics.js`. Raja ki file badalni pare to pehle aap se poochna.

**10. Black Flame ka ishara.** Teen ungliyan, haath ke joron se; sirf jab `0` mil chuka ho.
- Ho gaya jab: purane ishare kharab na hon; warna kaam wapas, `0` aur khula haath rahe.
- Check: test (nakli haath), phir aap asli haath se 10 dafa. Pehle: kuch nahi.
- Files: `gestures.js`, `hand.js`, `words.js`

**11. Sab aik saath.** 2 region load, fauj, boss, purani kahani; saare tests, build, FPS; docs.
- Ho gaya jab: spec ke success criteria nishan-zada hon.
- Check: saare tests, browser, FPS. Pehle: 1–10
- Files: `SPEC-region-kit.md`, `CAPABILITY-MAP-V3.md`, `tasks/todo.md`

**Checkpoint B (5 ke baad):** test boss ki tasveerein aap ko; 7 hisson ke boss game mein jorne shuru.
**Checkpoint C (aakhir):** aap khelen: zameen bina atke aati hai? Black Flame ka ishara asli haath se chalta hai?

## Doosron ke saath sanjhi files

- `region-list.js`: har hissa sirf apni aik line jora ga.
- `main.js`, `world.js`, `combat.js`, `creatures.js`, `foes.js`, `quests.js`, `save.js`: **sirf region-kit** badlega; baqi hisse apni files mein rahen. Kuch kami ho to region-kit se mangen.
- `words.js`, `story.js`: region ke lafz us ki apni file mein, yahan nahi.
- `public/models/LICENSE.txt`: har naye model ki apni line.

## Khatre

- **Boss ka qaida kam pare:** dragons aur stone-giant sab se alag hain; test boss hawa aur giant dono azmata hai. Phir bhi qaide mein baad mein izafa ho sakta hai.
- **Loading ki atak:** pieces aur shaders pehli dafa bante waqt picture atak sakti hai; is liye thora thora aur naap kar.
- **Raftaar:** 9 ka asal sabab abhi naapa nahi gaya; hadd se masla hal na ho to ruk kar bataunga.
- **Ishara:** asli webcam par sirf aap check kar sakte hain.

## "Shuru karo" ka matlab haan hoga

- `SPEC-region-kit.md`, yeh plan aur in ke commit par
- **Is mein shamil nahi:** koi download, Raja ki files badalna, aur push
