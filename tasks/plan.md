# Plan: Urna, jhaaru, camera aur anime chehra (V2, hissa 5)

Source spec: `SPEC-flight.md`. Manzoor: 2026-12-23.

**Tarteeb:** sar ki jaanch → urna → utarna aur girna → jhaaru → camera → chehra → aakhri checks

## Phase 1: Pehle urna
- [ ] **1. Sar ki jaanch.** `base_female.zip` download, license file aur banane wale ke page par pakka. Dekhna ke sar us ke jism par baithta hai aur palkein hilti hain. Check: tasveerein, 3 MB tak. License CC0 na ho ya sar na baithe to chehra code se. Pehle: koi nahi
- [ ] **2. Azaad urna.** `F` se uthna, `W` jidhar dekho, 10 aur 20 m/s, naram rukna, 150 m ki hadd. Zameen, deewar, tane aur patthar ke andar na jaye. Check: 100 random uraanein. Files: `flight.js` (naya), `physics.js`, `player.js`, `main.js`, tests. Pehle: koi nahi
- [ ] **3. Utarna aur girna.** Phir se `F` par 6 s mein naram utarna: chhat, malbe aur jheel par bhi. Dhamaka lage to gir kar uthna. Check: 100 m se gir kar zameen chhoone ke 4 s mein khari. Files: `flight.js`, `player.js`, `physics.js`, tests. Pehle: 2
- [ ] **4. Hawa mein us ka andaz.** Ruki ho to seedhi, tez ho to aage jhuki; chogha aur baal peeche lehrayen, 40 m/s par bhi jism ke andar na jayen. Check: tests, har taraf se screenshots. Files: `girl.js`, `girl-clothes.js`, tests. Pehle: 2

**Checkpoint A:** urna, utarna, girna aur chhe jadoo hawa se chalte hain. Tests, build aur FPS theek.

## Phase 2: Jhaaru aur camera
- [ ] **5. Jhaaru.** Doosri dafa `F` se aaye, 22 aur 40 m/s, mor par jhukna. Bethna, baayan haath jhaaru par, daayan khali. Roshni ki lakeer; first person mein jhaaru ka agla hissa. Check: 1 km 23–28 s mein. Files: `broom.js` (naya), `flight.js`, `girl.js`, `main.js`, tests. Pehle: 3, 4
- [ ] **6. Tez raftaar par dunya.** Zameen aur darakht waqt se pehle tayyar hon: abhi darakht har 0.25 s baad dekhe jate hain, aur itne mein jhaaru 10 m nikal jata hai. Oonchai par kuch na jaage. Check: 40 m/s par koi tana paar na ho, kuch achanak na uge. Files: `forest.js`, `physics.js`, `plants.js`, tests. Pehle: 5
- [ ] **7. Camera charon taraf.** Ruki ho to us ke gird ghoome; chalte ya jadoo karte hi 0.3 s mein mur jaye. Tez urte hue camera thora peeche, kinare par hawa ki lakeerein. Check: jadoo hamesha screen ke beech lage, camera deewar mein na jaye. Files: `view.js`, `player.js`, `girl.js`, `main.js`, tests. Pehle: 2, 5

**Checkpoint B:** har jadoo hawa se, dono view mein. Raftaar chalne ke muqable mein 5 FPS se zyada kam na ho.

## Phase 3: Chehra aur aakhri checks
- [ ] **8. Anime chehra.** Bari aankhein, do rang ki jild, palkein jhapakna, jadoo par munh thora khulna, girte hue aankhein band. Hat aur baal theek baithen. Check: qareeb se tasveerein, saamne, side aur neeche se. Files: `face.js` (naya), `girl.js`, `public/models/`, tests. Pehle: 1, 7
- [ ] **9. Aakhri checks aur docs.** Camera ke saath FPS (40 m/s par aur 100 m oonchai se), bahar se koi file na aaye, production build, `SPEC.md` update. Pehle: sab

**Checkpoint C:** aap khelen: urna maza deta hai? Chehra khoobsurat hai?

Har kaam mein: pehle test, phir code, saare 210 purane tests aur build, alag commit. Push nahi.

## Khatre
- **Raftaar:** jungle mein neeche tez urne par bohat darakht ek saath jaagte hain. Kam pare to sirf raaste wale jagaunga.
- **Sar aur jism alag packs ke hain:** gardan ka jor nazar aa sakta hai. Chogha aur baal us ko dhaanp lenge, warna code wala chehra.
