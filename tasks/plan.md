# Plan: Wizard larki (V2, hissa 3)

Source spec: SPEC-wizard-girl.md
Status: manzoor (2026-12-23). Progress `tasks/todo.md` mein hai. Hissa 2 ka plan git history mein hai.

**Tarteeb:** raftaar → model ki jaanch → peeche wala view → jadoo → haath → kapre → girna → uthna → docs

## Phase 1: Pehle khatre wali cheezein
- **1. Raftaar ka naap.** 1080p, camera ke saath, sab towers aur ghar tootte hue; aap ka Chrome band ho. 30 FPS se kam aye to wajah dhoond kar ruk jaunga aur aap ko bataunga.
- **2. Model ki jaanch.** Quaternius ke do muft packs download: larki aur harkatein. License, ungliyon ki haddiyan, chalne/bhaagne/uthne ke clips aur size check. Sirf zaroori hissa `public/models/` mein, 5 MB tak. Kuch theek na nikle to ruk kar poochunga.

## Phase 2: Dono view
- **3. `V` se larki peeche se dikhe.** Khari ho, chale, bhaage; paon zameen par. Camera deewar aur zameen se bache. Check: camera ke tests, screenshots, pehla view waisa hi. Files: `view.js`, `girl.js` (naye), `player.js`, `physics.js`, `main.js`. Pehle: 2
- **4. Chhe jadoo dono view mein.** Nishana ek hi rahe, pohanch larki se napi jaye, camera aur larki ke beech ki cheez na lage. Slash bhi. Check: dono view ke tests aur screenshots. Files: `spells.js`, `slash.js`, `main.js`, tests. Pehle: 3
- **5. Daayan haath aap ka.** Bazu webcam ke haath ke peeche jaye, ungliyan naqal karen, jadoo aur roshni wahin se niklen. Camera ke baghair har jadoo ki harkat. Check: chhe isharon ke screenshots. Files: `girl.js`, `hand-model.js`, `main.js`. Pehle: 4

**Checkpoint A:** aap `V` daba kar dono view mein khelen. Camera ki doori aur haath theek hain?

## Phase 3: Kapre aur physics
- **6. Hat, chogha, baal, belt.** Code se; chalne, hawa aur toofan se lehrayen, tangon mein na ghusein. Check: lehrane ke tests, aage/peeche/side ke screenshots. Files: `girl-clothes.js` (naya), `girl.js`, tests. Pehle: 5
- **7. Dhamake se girna.** Kareeb 11 jure hue hisse, sirf girte waqt. 2 m par fireball giraye, 10 m par nahi; bara tez tukra bhi giraye. Files: `physics.js`, `spells.js`, `girl.js`, `player.js`, tests. Pehle: 6
- **8. Uthna.** 4 s ke andar khali jagah par khari ho; us waqt chalna aur jadoo band, pakri cheez gir jaye. Pehle view mein sirf halka hilna. Check: 100 baar girane ka test. Files: `player.js`, `girl.js`, `view.js`, `main.js`, tests. Pehle: 7

**Checkpoint B:** aap larki ko dhamake se girayen. Girna asli lagta hai? Kapre theek hain?

## Phase 4: Pakka karna
- **9. Aakhri checks aur docs.** Raftaar pehle aur baad (chalte 2 ms, girte 3 ms tak), production build, bahar se koi file na aye, `SPEC.md` update. Pehle: 8

Har kaam mein: pehle test, phir code, saare tests aur build, alag commit. Push nahi.

## Khatre
- **Ungliyan:** 21 points ko model ki haddiyon par bithana sab se mushkil hissa hai. Isi liye haddiyan kaam 2 mein check hongi.
- **Kapre jism mein ghusna:** thora bohat ho sakta hai; tez rehna pehle hai.
