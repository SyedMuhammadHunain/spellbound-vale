# Plan: Slash aur Glow

Source spec: SPEC-slash-and-glow.md
Status: approved through `/build auto`. V1 ka plan git history mein hai. Progress `tasks/todo.md` mein hai.

**Tarteeb:** cut ka hisaab → mouse se slash → chutki ka ishara → glow → raftaar

**Bare faisle**
- Pehle mouse se slash chalega, phir camera. Is tarah cut aur ishare ke masle alag alag pakre jayenge.
- Aankh aur lakeer ke do siron se aik seedhi satah banti hai; us ke upar wali eentein kat-ti hain.
- Glow Three.js ke apne bloom se. Koi nayi library nahi.

## Phase 1: Kaatna
- **1. Tower ka cut.** Seedhi aur tirchi lakeer se upar ka hissa alag ho, neeche wala khara rahe, aur jo lakeer mein nahi wo mehfooz rahe. Check: naye tests, aur heal har eent wapas laye. Files: `slash.js` (naya), `debris.js`, `tests/slash.test.js`
- **2. Phislna, phir bikharna.** Kata hissa aadha second poora phisle, phir eenton mein gire. Check: test aur screenshots. Files: `slash.js`, `debris.js`. Pehle: 1
- **3. Mouse se slash.** Menu mein key `6`; click ya `Space` daba kar lakeer kheencho, chhorne par kate; tab tak nazar ruki rahe. Lakeer chamke, ghaas kate, chhoti lakeer se kuch na ho. Check: browser test, do buildings aik slash mein. Files: `gestures.js`, `main.js`, `spells.js`, `slash.js`, `world.js`. Pehle: 2

**Checkpoint A:** mouse se slash chale, purane 26 tests pass, aap khel kar dekh sakte hain.

## Phase 2: Haath
- **4. Chutki pehchanna.** Angutha aur ungli ka faasla haath ke size se naapna. Mutthi, hatheli, victory, ungli aur thumbs up kabhi chutki na samjhe jayein. Check: tests, aur sample tasveerein. Files: `slash.js`, `hand.js`, `tests/`. Pehle: 3
- **5. Haath se slash.** Chutki → kheencho → kholo. Us ke baad ghalti se fireball na chale; haath gum ho to slash cancel. Check: tests aur nakli webcam. Files: `gestures.js`, `main.js`, `player.js`. Pehle: 4

**Checkpoint B:** aap apne haath se 10 slash karein, kam az kam 8 chalein. Purane paanch ishare bhi isi waqt check honge.

## Phase 3: Glow
- **6. Chamak.** Fireball, bijli, lakeer, chhari aur suraj chamkein; ghaas, ghar aur menu saaf rahein; charge par kinare andhere hon. Check: pehle aur baad ke screenshots. Files: `main.js`, `effects.js`, `style.css`. Pehle: 5
- **7. Raftaar.** 1080p par camera aur glow ke saath 30+ FPS; kam ho to glow halki quality par. Check: FPS naapna. Files: `main.js`. Pehle: 6

**Checkpoint C:** spec ki saari shartein poori, build theek.

## Khatre
- Chutki aur mutthi milti julti hain. Shak ho to mutthi maani jayegi, taake purana magic kharab na ho.
- Tez harkat mein camera haath kho sakta hai. Bohat chhota waqfa maaf hoga, lamba ho to cancel.
- Glow se cartoon rang phike par sakte hain. Is liye pehle aur baad ka muqabla hoga.
