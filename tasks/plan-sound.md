# Plan: Awaaz (sound)

Source spec: `SPEC-sound.md`. Yeh plan saton ilaqon ke main mein aane ke **baad** shuru hota hai. Aap ki haan ke baad hi banana hai.

**Tarteeb:** awaaz ka dil → pehli paanch awaazein aur aik boss ki dhun (aap sunen) → jadoo aur dunya (aap sunen) → log aur bosses → menu, raftaar, aakhri sunna.
Har kaam mein: pehle test, phir code, saare tests aur build, browser mein napi hui awaaz, alag commit.

**Kaun kis ka muhtaj hai:** 1 sab ki bunyad hai. 2 (files) music, qudrat aur tootne se pehle. 1 aur 2 ke baad 5 se 13 aik doosre se alag hain, is liye agents sath sath bana sakte hain. 14 se 17 aakhir mein.

## Phase 0: Bunyad aur pehla sunna
- [x] **1. Awaaz ka dil.** `sound.play`, `sound.loop`, teen hisse (music, sounds, voices), hadd lagane wala limiter, 32 awaazon ki hadd, taraf aur doori, farq farq variants. Pehle click tak khamoshi, page chhupe to khamoshi. Done: aik code se bani awaaz browser mein bajti aur napi jati hai; Web Audio na ho to game waisi hi chalti hai. Check: test naqli Web Audio se (ginti, darja, doori), browser mein koi error nahi. Pehle: kuch nahi. Files: `sound.js`, `sound-list.js`, `sound-makers.js`, `main.js`, `sound.test.js`
- [x] **2. Files ki fehrist, download nahi.** Har music aur asli awaaz ke liye CC0 file dhoondna, us ke apne page par license parhna, aur har boss ke liye 2 namune. Done: `tasks/sound-files.md` mein naam, jagah, size, license, kaam. Check: har line ka license page dekha hua; kul 60 MB se kam. **Yahan ruk kar aap se poochunga.** Pehle: kuch nahi. Files: `tasks/sound-files.md`
- [ ] **3. Pehli paanch awaazein.** Aap ki haan ke baad sirf thori files: qadam (ghaas, pathar), Fireball ka chalna aur dhamaka, hawa, aik button. Done: khelte hue sahi waqt aur taraf se aati hain; `LICENSE.txt` mein har file ki line. Check: test (file maujood, license likha), browser. Pehle: 1, 2. Files: `public/sounds/`, `sound-list.js`, `main.js`, `sound-files.test.js`
- [x] **4. Music ka dimagh aur aik boss.** `music.js`: kab kaunsi dhun, naram badlao, boss se pehle khamoshi, roop badalne par dhol phir choir, kam jaan par dabi awaaz aur dil ki dharkan. Demon Raja ki dhun poori. Done: larai shuru se jeet tak dhun aik dafa bhi dobara shuru na ho. Check: test har haalat ka, browser mein larai ki recording napi hui. Pehle: 1, 2. Files: `music.js`, `sound-list.js`, `sound-makers.js`, `boss-game.js`, `music.test.js`

**Checkpoint 1: aap sunen.** Andaz sahi hai? Dhun boss ke laayak hai? Awaaz zyada ya kam? Aap ki haan ke baghair aage nahi.

## Phase 1: Jadoo aur dunya
- [ ] **5. Das jadoo.** Ishara banana, wand ki goonj, chalna, urna, lagna, aur nakaam ishare ki naram "nahi". Done: das ke das sirf awaaz se alag pehchane jayen (naap mein bhi alag). Check: test ke har jadoo ki teeno awaazein hain; har aik ka naqsha (spectrum) alag. Pehle: 1. Files: `sound-makers.js`, `sound-list.js`, `spells.js`, `effects.js`, `spell-sounds.test.js`
- [ ] **6. Us ka chalna aur urna.** Qadam: ghaas, rasta, pathar, lakri, ret, barf, pani, keechar; leap, utarna, kapra, jharu aur paron ki hawa. Done: zameen badalte hi qadam badle; raftaar ke sath hawa barhe. Check: test har zameen ka, browser mein shehar se jungle tak. Pehle: 1, 2. Files: `steps.js`, `sound-list.js`, `main.js`, `steps.test.js`
- [x] **7. Mausam, waqt aur pani.** Barish, garaj (chamak ke baad, doori se), toofan, dhund; subah ke parinde, shaam ke jheengar, raat ke ullu; darya, jheel, fawwara, abshar. Done: har waqt aur mausam alag sunai de, koi loop khatke nahi. Check: test (kya kab bajta hai, dheere badalta hai), loops ki naap. Pehle: 1, 2. Files: `nature.js`, `sound-list.js`, `main.js`, `nature.test.js`
- [ ] **8. Goonj aur dabi awaaz.** Ghaar, hall, haram mein goonj; pani ke neeche aur dhund mein dabi hui. Done: andar jate hi 1 s mein naram se badle. Check: test jagah ka, browser. Pehle: 7. Files: `sound.js`, `nature.js`, `sound-space.test.js`
- [ ] **9. Tootna, girna, aag, ilaj.** Pathar, lakri, sheesha, khaprail, barf, fasal; tower ka lamba girna; pere ka charcharana; aag aur bujhne ki "hiss"; Heal par sab wapas jurne ki khankhanahat. Done: sau tukre aik bari awaaz banein, shor nahi. Check: test har cheez ka aur 32 ki hadd ka, tower girane mein raftaar. Pehle: 1, 2. Files: `breaking-sounds.js`, `physics.js`, `reactions.js`, `sound-list.js`, test
- [ ] **10. Zinda shehar aur janwar.** Darwaze, chakki, ghante wale tower ka sach mein bajna, totay, hiran aur baqi janwar. Done: ghanta usi waqt baje jab hilta nazar aaye. Check: test har qism ka, browser. Pehle: 1, 2. Files: `town-things.js`, `parrots.js`, `sound-list.js`, `nature.js`, test

**Checkpoint 2: aap sunen.** Aankhein band kar ke jungle, abshar, gaon alag pata chalte hain? Kuch kaan ko chubhta hai?

## Phase 2: Log aur bosses
- [x] **11. Chhoti awaazein.** Likhai ke harfon ke sath babble; har bolne wale ki apni awaaz, khush, udaas, dara hua; witch ki saans, "ha", chot, hansi (zyada se zyada har teesre jadoo par). Done: har shakhs ka fehrist mein apna andaz. Check: test sab logon ki fehrist par, browser mein do log. Pehle: 1. Files: `voices.js`, `sound-list.js`, `talk.js`, `girl-acts.js`, `voices.test.js`
- [ ] **12. Makhlooq.** Har qism ki pukar, hamla, chot aur ant; goblin aur dushman fauj aik bari awaaz. Done: `KINDS` ki koi qism khamosh nahi. Check: test poori fehrist par, 8 jaag kar larai. Pehle: 1, 2. Files: `creatures.js`, `foes.js`, `sound-list.js`, test
- [ ] **13. Baqi saat bosses ki dhunein.** Vorrak, Aurelle, Gobbo, Odran, Orrud, Ossaren, Demon Rani; jahan achhi file na mile wahan dhol, taar aur choir se code mein sada dhun. Sath din, shaam, raat aur saton ilaqon ka naram music. Done: aath bosses, aath dhunein, sab roop ke sath barhein. Check: test har boss aur ilaqe ka, barabar loudness ki naap. Pehle: 4. Files: `sound-list.js`, `music.js`, `public/sounds/`, test
- [ ] **14. Bosses ki awaaz.** Qadam, saans, garaj, chot, hansi; **har hamle ki apni khabardar karne wali awaaz**, jo tasveer wale ishare ke sath shuru ho. Demon Rani purwaqar, kabhi lubhane wali nahi. Done: kisi boss ka koi hamla khamosh nahi. Check: test sab bosses ke `attacks` par, bot ki aik larai mein waqt ki naap. Pehle: 13. Files: `boss-world.js`, `sound-list.js`, `sound-makers.js`, test

**Checkpoint 3 (main khud):** saare tests, bot saton ilaqe awaaz ke sath khele, koi error nahi.

## Phase 3: Mukammal karna
- [ ] **15. Menu, kitaab aur kahani.** Menu ki dhun pehle click par, safhe, button, slider; quest mila, qadam poora, raaz, rang, inaam. Done: har button ki awaaz. Check: test sab buttons par, browser. Pehle: 4. Files: `book.js`, `menu.js`, `quest-game.js`, `sound-list.js`, test
- [x] **16. Settings aur `M`.** Teen slider (Music, Sounds, Voices), sab band ka button, `M`; save rahe. Pause mein sirf naram music. Done: badalte hi asar, reload ke baad wahi. Check: test, browser mein mouse aur keyboard se (kitaab ko haath chalata hi nahi, is liye nakli haath ki jaanch nahi). Pehle: 1. Files: `settings.js`, `book-pages.js`, `sound.js`, `main.js`, `settings.test.js`
- [ ] **17. Kuch bhoola nahi, aur aakhri kaam.** Aik test sab fehriston se guzre: jadoo, zameen, maadda, makhlooq, hamle, log, buttons, files, licenses. Raftaar awaaz ke sath aur baghair, 1080p; files ka size; docs aur capability map. Done: spec ke saare nishan. Check: poore tests, build, FPS ka farq 2 se kam. Pehle: sab. Files: `sound-all.test.js`, `SPEC-sound.md`, `SPEC.md`, `CAPABILITY-MAP-V3.md`

**Checkpoint 4: aap sunen.** Kya yeh khoobsurat hai? Aik ghante baad bhi koi cheez tang nahi karti?

## Saanjhi files
`sound-list.js` ko sab chhuenge. Is liye kaam 1 mein isay hisson mein banana hai (jadoo, qudrat, tootna, log, bosses, menu), taake agents aik doosre ki line na badlein. `main.js` sirf main jorunga.

## Khatre
- **Aik andaz ka CC0 music shayad na mile.** Is liye kaam 2 sab se pehle, aur kaam 4 mein sirf aik boss par azmaish. Na mile to sada dhun code se.
- **Main sun nahi sakta,** sirf naap sakta hoon. Is liye teen dafa aap ka sunna zaroori hai.
- **"CC0" likha ho magar kisi aur ka kaam nikle.** Shak wali file nahi leni, chahe achhi ho.
- **Shor.** 32 ki hadd, darje aur limiter pehle din se.
- **Raftaar:** bari files dheere khulti hain, is liye music stream ho aur ilaqe ki awaazein ilaqe ke sath aayen.
- **Browser** pehle click se pehle awaaz nahi chalata; is ka koi rasta nahi, aur nikalna bhi nahi.

## Faisle jo aap ke hain
1. Files ki fehrist par haan (kaam 2).
2. Teen dafa sun kar batana: checkpoint 1, 2 aur 4.
