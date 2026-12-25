# Plan: Dragons (V3, hissa 26)

Source spec: `SPEC-dragons.md`. `region-kit` (`SPEC-region-kit.md`) pehle ban chuka maan kar chalte hain.

**Tarteeb:** pehle mushkil cheezein azmana (raftaar, pahar ki choti, hawa mein larai) → achhe dragon → boss → quest. Har kaam mein: pehle test, phir code, saare tests aur build, tasveer, alag commit.

## Phase 0: Bunyad
- [ ] **1. Pahar ki chauri choti.** Kya: `TOP` 8 se 22 m. Ho gaya jab: 44 m hamwar jagah ho, raasta upar tak chale, kitaab ka panna upar hi ho. Check: test (pahar, raaste, raaz), browser mein paidal aur jhaaru se. Pehle: aap ki haan. Files: `mountains.js`, `forest.js`, `tests/big-mountain.test.js`
- [ ] **2. Achhe dragon ka jism aur raftaar.** Kya: code se bana jism, paas aur door ki shakl, par, gardan, dum shader mein hilein. Ho gaya jab: 12 dragon, 6 rang, 3 banawat, 3 draw call tak. Check: test (ginti, triangles), tasveer, FPS bagh aur sheher mein (2 FPS se zyada kami nahi). Pehle: kuch nahi. Files: `dragon-view.js` (nayi), `region-dragons.js` (nayi), `tests/dragon-view.test.js`

**Checkpoint A:** aap tasveerein dekhen. Dragon shandaar lagte hain? Nahi to model par baat hogi, aage nahi barhenge.

## Phase 1: Achhe dragon
- [ ] **3. Un ki zindagi.** Kya: chakkar, glide, utarna, aaram, sona, dobara urna; paas aane par dekhna, saath urna, `E` se sehlana; jadoo se urna, Heal se nachna. Ho gaya jab: koi darakht, chhat, mandir ya qile ke badal mein na ghuse, aur koi jadoo unhein na chhuye. Check: test (10 jadoo, baithne ki jagahein khali), browser. Pehle: 2. Files: `dragon-sky.js` (nayi), `dragon-view.js`, `region-dragons.js`, `tests/dragon-sky.test.js`

## Phase 2: Hawa mein larai
- [ ] **4. Asman ki larai ki bunyad.** Kya: khud chakkar, right button se jhapatna, chot se jhaaru se na girna, narmi se neeche aana, upar neeche ke laal nishan, aim ki madad, camera. Ho gaya jab: ek udte nishane par sirf mouse se aur ishare + mouse se dono view mein jadoo lage. Check: test (lead, nishan, na girna), browser ek aazmaishi nishane par. Pehle: 2. Files: `sky-fight.js` (nayi), `player.js`, `combat.js`, `life-bar.js`, `view.js`
- [ ] **5. Jadoo hawa mein.** Kya: Storm aur Black Hole nishane ki oonchai par banein; baqi aath udte dushman tak pohanchein. Ho gaya jab: dason jadoo 40 m door hawa mein asar karein aur zameen wala asar pehle jaisa rahe. Check: purane jadoo ke tests, naya test, browser. Pehle: 4. Files: `spells.js`, `black-hole.js`, `sky-fight.js`, `tests/sky-spells.test.js`

**Checkpoint B:** aap aazmaishi nishane se khelen. Urte hue nishana lagana aasan hai?

## Phase 3: Vorrak
- [ ] **6. Us ke qaide.** Kya: do form, 6 hamle, par ka tootna, 10 jadoo ke jawab. Ho gaya jab: ishare ke baghair koi chot nahi, koi aik jadoo kaafi nahi, bot 2 se 4 minute mein jeete. Check: `tests/dragons-boss.test.js`, `tests/dragon-bot.test.js`. Pehle: 4. Files: `dragons-boss.js` (nayi), do test files
- [ ] **7. Us ka jism aur jadoo.** Kya: plates, par, seeng, dum ke tukre jo tootein; saans, baraf ke teer, bijli ke ghere; harkat: par maarna, ghota, girna, ghasitna. Ho gaya jab: 12,000 triangles aur 24 draw call ke andar. Check: tasveer har taraf se aur har hamle ki, FPS. Pehle: 6. Files: `dragon-shape.js` (nayi), `dragon-magic.js` (nayi), `tests/dragon-shape.test.js`
- [ ] **8. Larai jor kar.** Kya: kit ke `BOSS` mein jorna: aana, par tootne ka manzar, aakhri waar, haar aur dobara. Ho gaya jab: choti par poori larai jeeti ja sake, har jadoo jadwal jaisa. Check: browser dono view mein, mouse aur ishare, FPS 35+. Pehle: 1, 5, 7. Files: `dragons-boss.js`, `dragon-shape.js`, `region-dragons.js`, `tests/dragons-fight.test.js`

**Checkpoint C:** aap Vorrak se larein: shandaar, saaf aur insaf wali larai hai?

## Phase 4: Kahani
- [ ] **9. Do nayi makhlooq.** Kya: ember lizard aur rock kite raaste par; har hamle se pehle ishara. Ho gaya jab: dason jadoo ka asar ho, 6 se zyada na jaagein. Check: test, browser, FPS 35+. Pehle: region-kit. Files: `dragon-creatures.js` (nayi), `region-dragons.js`, `tests/dragon-creatures.test.js`
- [ ] **10. Quest, Ysolde, Nim.** Kya: chhe qadam, teen scale, Nim ko Heal se manana. Ho gaya jab: Raja ke baad khule, reload par wahin se, baqi naye modules ke baghair chale. Check: quest test, browser shuru se aakhir tak. Pehle: 3, 8, 9. Files: `region-dragons.js`, `dragon-sky.js`, `tests/dragon-quest.test.js`
- [ ] **11. Do raaz aur inaam.** Kya: boorha dragon, sunehre ande, saath urne wale dragon, Nim bagh mein. Ho gaya jab: dono panne milein, inaam reload ke baad bhi rahe. Check: test, browser. Pehle: 10. Files: `region-dragons.js`, `dragon-sky.js`, `tests/dragon-secrets.test.js`
- [ ] **12. Sab aik saath.** Kya: poori kahani, raftaar, docs. Ho gaya jab: spec ke saare check poore. Check: saare tests, build, FPS (45 bahar, 35 larai), sirf localhost. Pehle: 11. Files: `SPEC-dragons.md`, `tasks/todo.md`, `CAPABILITY-MAP-V3.md`

**Checkpoint D:** aap shuru se khelen.

## Doosre modules ke saath sanjhi files
`player.js`, `combat.js`, `life-bar.js`, `view.js`, `spells.js`, `black-hole.js`, `mountains.js`, `forest.js`, `tasks/todo.md`, `CAPABILITY-MAP-V3.md`.
Shayad `flight.js` (agar `sky-fight.js` se kaam na chale). `main.js`, `quests.js`, `story.js`, `save.js` region-kit ke zimme hain; hum nahi chherte.
In mein tabdeeli chhoti, aur ek waqt mein aik agent.

## Khatre
- **Raftaar:** pahar se poori dunya dikhti hai, aur larai upar se hai. Kaam 2 aur 7 mein pehle naapna.
- **Pahar badalna:** raasta ya tasveer bigar sakti hai; kaam 1 sab se pehle.
- **Aim aur camera:** hawa mein chakkar aa sakta hai. Calm setting mein camera khud na ghoome, Checkpoint B par aap faisla karein.
- **Dragon ka roop:** code se bana jism sada lag sakta hai (Checkpoint A).
- **Webcam:** main sirf nakli haath se test kar sakta hoon.
