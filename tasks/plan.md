# Plan: Anime polish (V2, hissa 10)

Source spec: `SPEC-anime-polish.md`. Aap ke "shuru karo" kehne tak code nahi badlega.

**Tarteeb:** paint ki hui satah → towers → bagh ke ghar → darakht → phool aur poday → ghaas → pahar aur aasman → aakhri checks

## Phase 1: Imaratein
- [ ] **1. Paint ki hui satah.** Lakri mein reshe, patthar mein narm dhabbe, chhat par tiles, plaster par brush; dhoop wale kinare halke, deewar neeche se zara gehri; poori imarat mein koi roshan darz nahi. Check: soti, jaagti aur tooti imarat mein satah aik jaisi; 5 m se chaaron cheezein alag pehchani jayen; barf aur baarish theek. Files: `paint.js`, `foliage.js`, `shapes.js`, `debris.js`, `village-view.js`, tests. Pehle: koi nahi
- [ ] **2. Towers.** Nokili hamwar chhat jo neeche se bahar muray, gol sar wala darwaza aur khirkiyan patthar ke frame mein, upar ke ghere ke neeche sahare, lehrata jhanda. Check: kam se kam 30 tukre; girna, jalna aur heal pehle jaisa; khirkiyan raat ko roshan. Files: `buildings.js`, `building-parts.js`, `shapes.js`, `motion.js`, tests. Pehle: 1
- [ ] **3. Bagh ke 2 ghar.** Gaon wale hisson se: beam, frame, shutter, chimney, phoolon ke dabbe. Check: wahi jagah, size aur chhat ka rang; tukre hawa mein latke na hon. Files: `buildings.js`, `building-parts.js`, tests. Pehle: 1

**Checkpoint A:** towers, bagh aur paanchon gaon ki pehle/baad ki tasveerein; kaat, jala aur heal kar ke dekha hua. FPS purane code ke muqable mein. Kaam nahi rukega.

## Phase 2: Darakht aur zameen
- [ ] **4. Darakht.** Jarein, 2–3 shaakhein, paint ki hui chhaal; patte upar se halke peele, neeche se neelahat wale; gulabi darakht se girti pankhuriyan. Check: katna, jalna, uthana pehle jaisa; soye aur jaage darakht aik jaise; jungle mein FPS. Files: `trees.js`, `forest-view.js`, `foliage.js`, `strokes.js`, tests. Pehle: 1
- [ ] **5. Phool aur chhote poday.** Pack se tehni aur patton wale phool aur gol jhariyan, wahi jagah aur rang; nayi khumbiyan, clover aur chhote patthar. Check: paani, raste ya ghar mein kuch na uge; poday jalen aur katen; game mein 2 MB se zyada na barhe; license saath. Files: `plants.js`, `meadow.js`, `land.js`, `public/nature/`, tests. Pehle: koi nahi
- [ ] **6. Ghaas.** Qareeb se pursukoon: rang ke bare narm dhabbe, tinkon mein kam farq. Check: door aur qareeb ki ghaas ke beech koi lakeer nahi; hawa, jalna aur barf pehle jaise. Files: `plants.js`, `land.js`, tests. Pehle: 5

## Phase 3: Aasman aur aakhri checks
- [ ] **7. Pahar, baadal, sooraj.** Hare daaman, neelahat wali chattan, halki chotiyan; gol baadal, roshan kinara, lambe patle brush jaise baadal; sooraj ki saaf tikki aur narm ghera. Check: charon waqt mein achha; sooraj ke paas ke rang dhulen nahi. Files: `sky.js`, `land.js`, `glow.js`, tests. Pehle: koi nahi

**Checkpoint B:** waqt aur mausam ke 12 mel, dono view, jungle, jheel aur hawa se dekhe hue; jadoo saaf nazar aaye.

- [ ] **8. Raftaar aur docs.** Purana aur naya baari baari, 1080p camera ke saath: 3 FPS se zyada kami nahi; production build sirf localhost se baat kare; `SPEC.md` aur `CAPABILITY-MAP.md` update. Pehle: sab

**Checkpoint C:** aap khelen: kya ab sari dunya anime jaisi lagti hai?

Har kaam mein: pehle test, phir code, saare 372 purane tests aur build, pehle/baad ki tasveer, alag commit. Koi download nahi. Push nahi.

## Khatre
- **Raftaar:** paint ki hui satah har cheez par lagti hai, aur asli phoolon mein zyada tikon hain. Kaam 1, 4 aur 5 ke foran baad naapunga; hadd toote to pehle halka karunga, phir bhi na bane to aap se poochunga.
- **Darzein band karna:** sirf tasveer mein tukre zara bare honge, physics wahi rahegi. Kinare jhilmilayen to tareeqa badlunga.
- **Tower ki nayi chhat:** girne ka andaz badal sakta hai, is liye tooti hui halat purane tower ke saath rakh kar dekhunga.
- **Purane tests:** 3 physics tests kabhi kabhi khud girte hain. Sirf wohi giren to akele dobara chala kar dekhunga aur aakhir mein bataunga.

## "Shuru karo" ka matlab haan hoga
- is plan aur `SPEC-anime-polish.md` par, us ke "Decided without asking" samet
- `tasks/plan.md` aur `tasks/todo.md` mein mausam wale (mukammal) plan ki jagah yeh plan rakhne par. Aap ke 14 khule checks nayi list ke neeche mehfooz rahenge.
- **Push is mein shamil nahi**; us ke liye alag se "push krdo" likhein.
