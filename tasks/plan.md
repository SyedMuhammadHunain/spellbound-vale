# Plan: Khali haath aur slash (V2, hissa 2)

Source spec: SPEC-hand-slash.md
Status: manzoor (2026-12-23). Progress `tasks/todo.md` mein hai. Hissa 1 ka plan git history mein hai.

**Tarteeb:** haath → ungli ki roshni → waqt par kat → jamni duniya → circle → aap ka test

**Bare faisle**
- Haath ka code `player.js` se nikal kar `hand-model.js` mein jayega. Haath wahi 21 points follow karega, koi model download nahi.
- Line, nazar ki jagah aur nishana chhorte hi yaad rakhe jayenge. Is liye baad mein ghoomne ya chalne se kat nahi hilega.
- Jamni rang poori tasveer par ek chhota filter hoga (`glow.js`). Sunehri cheezen sunehri rahengi. Duniya ke apne rang nahi badlenge.

## Phase 1: Khali haath
- **1. Chari hatao, asli haath lagao.** Gol ungliyan, hatheli, lipta kapra, jamni aasteen; camera ke baghair aadha khula. Fireball hatheli se nikle. Check: chhe isharon ke screenshots, purane tests. Files: `hand-model.js` (naya), `player.js`, `spells.js`, `main.js`, `tests/spells.test.js`
- **2. Ungli ki roshni.** Nok par chune hue jadoo ka rang; chutki mein ungliyon ke beech sunehri roshni; baqi jadoo ungli se niklen. Check: har jadoo ka screenshot. Files: `hand-model.js`, `spells.js`, `main.js`. Pehle: 1

**Checkpoint A:** chhe jadoo chalen, tests aur build theek. Aap webcam se haath dekhen aur 10 slash karen. 8 se kam chalen to chutki ki hadein yahin theek hongi.

## Phase 2: Slash ka bara lamha
- **3. Kat 0.6 second baad.** Ghari pehle Node mein test hogi: chhorna, 0.6 s, kat. Ghoomne se kat na hile, beech mein doosra jadoo na chale, waqfa 1.5 s. Line kisi cheez par na ho to foran sirf ghaas kate. Files: `slash.js`, `spells.js`, `gestures.js`, `main.js`, `tests/slash.test.js`, `tests/gestures.test.js`. Pehle: 2
- **4. Jamni duniya.** 0.15 s mein aye, kat ke baad 0.5 s mein jaye; line poori screen par phaile. Ghaas aur aasman jamni, jadoo sunehra. Check: har qadam ka screenshot, FPS pehle aur baad. Files: `glow.js`, `effects.js`, `main.js`. Pehle: 3
- **5. Sunehra jadui circle.** Apne banaye harf; sab se qareebi nishane ke gird, kat jitna tircha, aahista ghoome. Check: size aur jhukao ke tests, tower/ghar/darakht ke screenshots. Files: `effects.js`, `slash.js`, `main.js`, `tests/slash.test.js`. Pehle: 4

**Checkpoint B:** aap tower aur ghar kaaten. Video jaisa lagta hai? Waqt, rang aur circle ka size yahan set honge.

## Phase 3: Pakka karna
- **6. Aakhri checks aur docs.** Slash haath ki sample video, mouse aur `Space` se; Heal; production build; FPS, aur saath hissa 1 ka ruka hua naap (computer khali ho tab). `SPEC.md` mein chari ki jagah khali haath. Pehle: 5

**Checkpoint C:** spec ki shartein poori, aap ka test ho gaya. Phir hissa 3 (wizard larki) ka spec.

## Khatre
- **Haath code se:** joron par ungliyan tooti lag sakti hain. Is liye pehla kaam yehi hai; achha na lage to model download karne se pehle aap se poochunga.
- **Jamni filter aur sunehra rang:** suraj aur safed baadal bhi roshan hain, wo sunehre bach sakte hain. Kaam 4 mein screenshot se check hoga.
- **Der:** 0.6 s aap ko lamba lag sakta hai. Teeno waqt ek jagah likhe honge, badalna aasan hoga.
