# Plan: Wizard Hands V1

Source spec: SPEC.md (with SPEC-green-garden.md and SPEC-spell-menu.md)
Status: approved through `/build auto`. Existing code is kept; telekinesis replaces shield. Progress is tracked in `tasks/todo.md`.

**Tarteeb:** zameen → tootne wali cheezein → magic → menu → camera wala haath → raftaar

## Phase 1: Duniya aur pehla wow
- **1. Specs saaf karna.** Purani baatein (60 darakht, 6 ghar, island, khule sawal) hatein, status sahi ho. Check: teeno specs aapas mein na takrayein. Files: 3 specs
- **2. Garden theek karna.** Kinare ki pahariyan itni oonchi hain ke aasman chhup raha hai; neechi hon. 2 towers, 2 ghar, 3 darakht, 3 talaab, phool, suraj. Check: charon taraf ke screenshots. Files: `ground.js`, `world.js`. Pehle: 1
- **3. Fireball se tower girana.** 30+ tukre, zameen par rukein, toota hua toota rahe. Check: tests aur screenshots. Files: `debris.js`, `spells.js`. Pehle: 2

**Checkpoint A:** aap keyboard aur mouse se khel kar batayein ke look aur tabahi pasand hai ya nahi.

## Phase 2: Baqi magic aur menu
- **4. Heal.** Masla mila: malbe ke zara peeche nishana ho to tower jurne ke bajaye darakht ugta hai. Malba qareeb ho to pehle building jure. Check: naya test. Files: `spells.js`, `tests/`. Pehle: 3
- **5. Bijli aur toofan.** Dono ghar, tower, darakht, ghaas aur pani par asar dikhayein. Check: screenshots. Files: `spells.js`, `effects.js`. Pehle: 3
- **6. Uthana aur phenkna.** Tukra ya poora darakht uthe, phenkne par building tode. Check: browser test. Files: `spells.js`. Pehle: 3
- **7. Magic menu.** `1`–`5`, wheel, aur `Tab` + click se chunna; click ke baad mouse wapas dekhne lage. Check: browser test. Files: `menu.js`, `main.js`. Pehle: 4, 5, 6

**Checkpoint B:** paanchon magic camera ke baghair chalein, tests pass, console mein koi error nahi.

## Phase 3: Camera aur haath
- **8. Camera chalu karna.** Haath pehchanne wala model load ho, video computer se bahar na jaye, camera na mile to saaf paigham aaye. Check: nakli camera aur network list. Files: `hand.js`, `main.js`. Pehle: 7
- **9. Asli haath.** Screen ka haath aap ki ungliyon ki naqal kare, paanchon ishare chalein. Check: **sirf aap kar sakte hain**, main sath sath theek karunga. Files: `player.js`, `gestures.js`. Pehle: 8
- **10. Raftaar.** 1080p par camera ke saath 30+ FPS; kam ho to ghaas aur saaye halke hon. Check: aap ke laptop par FPS. Files: `world.js`, `main.js`. Pehle: 9

**Checkpoint C:** camera kholne ke 30 second mein fireball se tower gire. V1 mukammal.

## Khatre
- Kam roshni mein ishare ghalat parhe ja sakte hain. Task 9 mein asli haath se set karenge.
- Camera aur 3D aik saath laptop ko slow kar sakte hain. FPS Checkpoint A par bhi napenge, taake jaldi pata chale.
