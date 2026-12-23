# Plan: Physics (V2, hissa 1)

Source spec: SPEC-physics.md
Status: code abhi shuru nahi hua. Progress `tasks/todo.md` mein hai. Slash aur Glow ka plan git history mein hai.

**Tarteeb:** tukre → raftaar → kata tower → takkar → pani aur hawa → chalna

**Bare faisle**
- Rapier se sirf `physics.js` baat karegi. Khari deewar jami rahegi, sirf toota tukra hilega; isi se game tez rahegi.
- Kata hissa ek jism hoga jis ke andar bohat se tukre hain. Zor ki takkar par wo alag ho jayenge.
- Physics barabar chhote qadmon mein chalegi, taake slow computer par bhi nateeja wahi ho.

## Phase 1: Buniyad
- **1. Tukre asli tarah giren.** Rapier install; zameen, tower, ghar aur darakht us mein. Fireball, bijli aur kamzor deewar ka girna isi se. Tukre takrayen, dher banen; pathar bhari, lakri halki. Heal har tukra bilkul wapas laye. Check: naye tests aur screenshots. Files: `physics.js` (naya), `debris.js`, `main.js`, `tests/physics.test.js`, `tests/debris.test.js`
- **2. Uthana, phenkna aur toofan.** Dono jadoo asli jism ko dhakka den; pehle jaisa mehsoos ho. Check: `tests/spells.test.js` aur 6 jadoo key se. Files: `spells.js`, `physics.js`. Pehle: 1
- **3. Raftaar ka pehla naap.** Dono tower aur dono ghar tor kar, 1080p, camera ke saath. 30 FPS se neeche aye to yahin theek karna, aage nahi barhna. Library start screen par garam ho. Files: `physics.js`, `main.js`. Pehle: 2

**Checkpoint A:** purane jadoo sab chalen, tests pass, build theek. Aap tower tor kar dekhen.

## Phase 2: Bari tabahi
- **4. Kata tower jhuk kar gire.** Upar ka hissa ek tukre mein, kam az kam 45° jhuke, phir takra kar bikhre. Seedhe cut par bhi dhakka mile. Check: tests, screenshots. Files: `slash.js`, `physics.js`, `debris.js`, `tests/slash.test.js`. Pehle: 3
- **5. Jis par gire wo bhi toote.** Tower ghar ke kam az kam 10 tukre tore; halka lagne par kuch na toote. Phenki hui cheez bhi isi qaide se. Check: tests, aur dono ka Heal. Files: `physics.js`, `debris.js`, `spells.js`. Pehle: 4

**Checkpoint B:** aap tower kaat kar ghar par girayen. Asli lagta hai? Girne ki raftaar aur zor yahan set honge.

## Phase 3: Pani, hawa, aap
- **6. Pani.** Lakri taire, pathar doobe; chheente aur phailti lehren. Check: tests aur screenshot. Files: `physics.js`, `world.js`, `effects.js`. Pehle: 5
- **7. Darakht hawa se hilen,** toofan ke paas zyada. Kate ya girte darakht na hilen. Check: screenshots. Files: `debris.js`, `world.js`. Pehle: 1
- **8. Tukron par chalna.** Chhote dher par charhna, deewar aur oonche dher par rukna, halke tukre hatana, kabhi na phansna. Check: tests aur browser. Files: `player.js`, `physics.js`. Pehle: 5
- **9. Aakhri naap aur docs.** FPS dobara, production build, `SPEC.md` mein nayi baatein. Pehle: 6, 7, 8

**Checkpoint C:** `SPEC-physics.md` ki saari shartein poori, aap ka apna test baqi. Phir hissa 2 (haath aur slash) ka spec.

## Khatre
- **Raftaar:** naap sirf physics ka hai (~3 ms), poori game ka nahi. Is liye task 3 jaldi rakha hai.
- **Khud ba khud uchhalna:** eentein ek doosre mein thori ghusi hon to library unhein uchhaal sakti hai. Task 1 mein iska test hoga.
- **Purane tests:** "aadha second phislna" aur "ek ek tukra hilna" wale tests naye bartao ke liye dobara likhe jayenge, sirf mitaye nahi.

## Tay shuda
- Apne haath se slash ka test (10 mein se 8) hissa 2, hand-slash, mein hoga.
