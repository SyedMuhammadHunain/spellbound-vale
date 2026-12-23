# Plan: UI (V2, hissa 8)

Source spec: `SPEC-ui.md`.

**Tarteeb:** tez `Space` → icons → ishara → webcam ka dabba → shuru ka page → heal aur uthao-phenko → aakhri checks

## Phase 1: Khelte waqt ki screen
- [ ] **1. Har dabana gine.** `Space` ya click kitna bhi chota ho, jadoo aik dafa chale; dabaye rakhne par pehle jaisa. Check: 50 mein se 50 tez `Space`; uthao-phenko pakre aur chhore; jadoo tayyar na ho to baad mein khud na chale. Files: `gestures.js`, `main.js`, tests. Pehle: koi nahi
- [ ] **2. Gol icons ki qatar.** Code se bane 6 icons, sunehra kinara, number, chuna hua bara aur chamakta, ghari jaisa cooldown, neeche naam; tayyar na ho to icon hile. Check: 9 icons bhi 1280×720 par aadhi chaurai mein aayen; `1`–`6`, wheel aur `Tab` + click pehle jaise. Files: `icons.js` (naya), `menu.js`, `style.css`, tests. Pehle: 1
- [ ] **3. Neeche ishara.** Camera aur keyboard ke liye alag line; 4 second baad ghayab; slash aur pakarne ke dauran agla qadam; "Mouse azad hai" wali line bhi yahin. Check: mouse lock na ho to screen par wajah likhi aaye. Files: `hint.js` (naya), `gestures.js`, `main.js`, `index.html`, tests. Pehle: 2
- [ ] **4. Webcam ka dabba khatam.** Us ki jagah haath ka chota nishan: haath nazar aaye to roshan, warna madham. Check: chhupi video par haath utni hi dafa parha jaye jitna pehle; nishan aadhe second mein badle. Files: `main.js`, `index.html`, `style.css`, `hint.js`, tests. Pehle: 3

**Checkpoint A:** icons, naam aur ishara roshan aasman, jamni lamhe aur dono view mein parhe jayen. Tasveerein dekh kar khud theek karunga, kaam nahi rukega.

## Phase 2: Shuru ka page aur do jadoo
- [ ] **5. Shuru ka page.** Peeche dunya nazar aaye; do buttons; teen cards: jadoo, slash (chutki, kheencho, chhoro ki 3 tasveerein), chalna aur urna. Check: 1280×720 par baghair scroll; `Enter` aur `Tab` chalein. Files: `index.html`, `style.css`, `icons.js`, `main.js`. Pehle: 2
- [ ] **6. Uthao-phenko aur heal nokile.** Pakri cheez ke gird jamni lakeerein, heal par sabz patte ring mein uthein. Check: in dono mein koi naram gol dhabba na bache; jadoo ka asar pehle jaisa. Files: `strokes.js`, `effects.js`, `spells.js`, tests. Pehle: koi nahi

## Phase 3: Aakhri checks
- [ ] **7. Raftaar aur docs.** Purana aur naya baari baari, 1080p camera ke saath; production build sirf localhost se baat kare; `SPEC.md` aur `CAPABILITY-MAP.md` update. Pehle: sab

**Checkpoint B:** aap khelen: screen video jaisi lagti hai? Slash sirf shuru ke page se samajh aata hai? Webcam se haath ka nishan theek chalta hai?

Har kaam mein: pehle test, phir code, saare 322 purane tests aur build, alag commit. Push nahi.

## Khatre
- **Chhupi video:** browser aisi video ko sust kar sakta hai jo nazar na aaye. Kaam 4 mein naapunga; sust hui to video 1 pixel ki, lagbhag be-rang rahegi.
- **Asli haath:** webcam ke saamne asli haath sirf aap dikha sakte hain. Main nakli camera se test karunga.

## "Shuru karo" ka matlab haan hoga
- is plan aur `SPEC-ui.md` par, us ke "Decided without asking" samet
- `tasks/plan.md` aur `tasks/todo.md` mein anime jadoo wale (mukammal) plan ki jagah yeh plan rakhne par. Aap ke 12 khule checks nayi list ke neeche mehfooz rahenge.
- `SPEC-day-weather.md` aur naye naqshe ko bhi commit karne par. Waqt aur mausam ka **kaam** is mein shamil nahi; us ka plan UI ke baad.
