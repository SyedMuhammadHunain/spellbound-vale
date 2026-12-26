// Every word of the story: what people say, and what the quests are called. Simple English, two short lines at a time.
// The words of a region stand in its own file, see region-list.js; at the end they are added here.
import { REGIONS } from './region-list.js';

export const PEOPLE_NAMES = {
  // the town
  pim: 'Pim, who sells cloth', berta: 'Berta, the baker', tomlin: 'Tomlin, the miller', hilda: 'Hilda, the smith',
  edwin: 'Old Edwin, who tells stories', bram: 'Bram, the watchman', osk: 'Osk, who mends the bridge',
  nella: 'Nella, from the inn', lise: 'Lise, who weaves', ivo: 'Ivo, the potter',
  // the farms
  greta: 'Greta, the farmer', hob: 'Hob, the farmer', milla: 'Milla, who sells apples',
  // the lake
  sanna: 'Sanna, who keeps the lanterns', jorrit: 'Jorrit, the fisher', tove: 'Tove, who smokes fish',
  // the forest and the hill
  rolf: 'Rolf, who burns charcoal',
  rurik: 'Rurik, the woodcutter', fenna: 'Fenna, who knows herbs', anselm: 'Anselm, who rings the bell', dorte: 'Dorte, who grinds flour',
};

// For every step: what stands at the edge of the screen, and what the person says. waits: before she has done it
export const QUEST_WORDS = {
  hat: {
    name: 'The lost hat',
    about: 'The wind took Pim’s hat. Now the clock tower wears it.',
    waits: 'Still up there! It looks good on the tower. It looked better on me.',
    steps: [
      { goal: 'Somebody in the town looks at the sky. Ask him why.', say: [
        'Do not look at my head! … You looked.',
        'The wind took my hat. My good one, with the feather!',
        'Now it sits on top of the clock tower and laughs at me.',
        'You can fly, or call the wind, or pull it down from here. I can only shout.',
      ] },
      { goal: 'Get Pim’s hat down from the clock tower' },
      { goal: 'Bring the hat back to Pim', say: [
        'My hat! Come here, you bad, beautiful thing.',
        'It smells of clouds now. I will never wash it again.',
        'Thank you, little witch. In this town your name is now “Up There”.',
      ] },
    ],
  },
  bread: {
    name: 'Bread for the bridge',
    about: 'No flour, no bread. No bread, no bridge.',
    waits: 'No flour yet? My oven is warm, and it is getting sad.',
    steps: [
      { goal: 'Berta the baker stands before a cold oven', say: [
        'No bread today. No flour! And Osk at the bridge has not eaten.',
        'You have not seen Osk hungry. He puts the stones in upside down.',
        'Please ask Tomlin at the mill what takes him so long.',
      ] },
      { goal: 'Ask Tomlin at the mill for flour', say: [
        'Flour? Listen. … Do you hear the wheel? No. Me neither.',
        'It is stuck. I pushed. I pulled. I said very bad words to it.',
        'It needs a real push. Wind, fire, lightning: I will look the other way.',
      ] },
      { goal: 'Free the water wheel behind the mill, by magic' },
      { goal: 'Tell Tomlin that his wheel turns', say: [
        'It turns! Oh, listen to it. Splash, creak, splash. My favourite song.',
        'Here is your flour. The white hand on the sack is mine. So is the one on your sleeve.',
      ] },
      { goal: 'Carry the flour to Berta', say: [
        'Flour! Stand back. A baker at work is like a storm, only warmer.',
        '… There. Hot, brown and singing. Hear how it cracks?',
        'Take this one to Osk at the bridge. Run, before you eat it yourself.',
      ] },
      { goal: 'Take the warm bread to Osk at the bridge', say: [
        'Is that …? It is still warm. Give me a moment. I have dust in my eye.',
        'Good bread holds a bridge together. Stones only help.',
        'Walk over it whenever you like. I will tell it that you are a friend.',
      ] },
    ],
  },
  lights: {
    name: 'Lights on the lake',
    about: 'Five lanterns swam away. They only glow at night.',
    waits: 'They glow only at night. Bring them light, and they will find the way home.',
    steps: [
      { goal: 'Sanna at the lake is counting her lanterns', say: [
        'One, two … no. Five are gone. They swam away while I slept.',
        'Every light on the lake is for somebody who is still out there.',
        'At night they glow a little. Go to them, or throw them some fire.',
        'Once they burn again, they fly home alone. They are clever. I made them.',
      ] },
      { goal: 'Wake the five lanterns on the lake, at night' },
      { goal: 'Tell Sanna that all the lights are home', say: [
        'Five! All five! I counted twice, and then once more, for fun.',
        'My father came home by these lights, every night.',
        'Tonight one of them burns for you. So you always find the way back.',
      ] },
    ],
  },
  ring: {
    name: 'The ring of stones',
    about: 'Something howls, far away, where the old stones stand.',
    waits: 'Did you go? You are still in one piece. Then you did not go.',
    steps: [
      { goal: 'Bram the watchman does not sleep well', say: [
        'Psst. Do you hear it at night? The howling?',
        'It comes from the old ring of stones, far out in the wild.',
        'I would go myself. But my knee. And my other knee. And I am afraid.',
        'You are not afraid. I can see it on your hat.',
      ] },
      { goal: 'Find the old ring of stones in the wild' },
      { goal: 'Wake what sleeps in the ring, and beat it' },
      { goal: 'Tell Bram that it is quiet again', say: [
        'It is quiet! Last night I heard only my own snoring.',
        'But something woke them. Stones do not howl for nothing.',
        'Go to old Edwin. He knows things that nobody wants to know.',
      ] },
    ],
  },
  mountains: {
    name: 'The one behind the mountains',
    about: 'Old Edwin has seen something. He has seen it all his life.',
    waits: 'Go on, child. The forest does not come to you. … I hope.',
    steps: [
      { goal: 'Old Edwin wants to tell you something', say: [
        'Sit down, child. No? Then stand. But do not talk so loud.',
        'Everybody here looks at the ground, or at their bread. Nobody looks up.',
        'Look up there. Behind the mountains.',
      ] },
      { goal: 'Look where Edwin points' },
      { goal: 'Listen to Edwin', say: [
        'You see her. Good. Then I am not a mad old man.',
        'She has been standing there since I was a child.',
        'In all those years she never moved. But last night … she turned her head.',
        'In the great forest there is somebody who serves her. Go and look. Only look!',
        'And, child? Come back. I am too old for a new favourite.',
      ] },
      { goal: 'Go to the edge of the great forest', say: [
        'The birds stop singing here. All of them, at the same moment.',
        'Between the trees, far away, a light goes on. It is purple. It waits.',
      ] },
    ],
  },
  dark: {
    name: 'The dark between the trees',
    about: 'A castle woke. Rolf went in, and did not come out.',
    waits: 'Not done yet? Stay near the path, child. And hold on to your hat.',
    steps: [
      { goal: 'Old Edwin has not slept since you came back', say: [
        'You saw the purple light. Good. Now I cannot call it a dream.',
        'There is a black castle in that forest. Its gate has been shut very long.',
        'Rolf went in to burn charcoal. His smoke stopped. He did not come back.',
        'Go in, child. Find Rolf. And if the castle calls, answer politely.',
      ] },
      { goal: 'Find Rolf, the charcoal burner, in the forest', say: [
        'Shh! Not so loud. The trees here repeat things.',
        'I am Rolf. I was burning charcoal. Then every bird stopped at once.',
        'Three purple fires woke up. They hold the gate of the castle shut.',
        'Cold will still one. A great wind will take one. The third has teeth.',
        'I dare not walk home. May I walk behind you? Quite far behind.',
      ] },
      { goal: 'Put out the three purple fires' },
      { goal: 'The gate is open. Go to the doors of the hall' },
      { goal: 'Beat the one who waits in the hall' },
      { goal: 'Tell Edwin what you have seen', say: [
        'You are back. Sit, before your knees decide it for you.',
        'A red light behind the mountains? I saw it too. I spilled my tea.',
        'That was her. She felt her servant fall, and she opened her eyes.',
        'He was not the only one. Others wait, in the water, the sand, the ice.',
        'Tonight we light lanterns for you. Tomorrow we worry. In that order.',
      ] },
    ],
  },
};

// What they say when they need nothing. any: always; the others when it is so.
// broken: their home lies in pieces. thanks: after their quest
export const CHATS = {
  pim: {
    any: ['Cloth! Red cloth, blue cloth, cloth that was red and is now blue!', 'I had a hat once. We do not talk about it.'],
    thanks: ['See? Now the wind can pull. I sewed on a string.', 'The hat says hello. Well, it nods.'],
    broken: ['My house! … It is very airy now. Could you make it less airy?'],
  },
  berta: {
    any: ['Never trust a thin loaf.', 'The oven and I get up at four. The oven complains more.'],
    thanks: ['For you the first bun is free. The second too. We will talk about the ninth.'],
    broken: ['My bakery! The bread is fine. Bread is brave. But the walls …'],
    night: ['Shh. The dough is asleep.'],
  },
  tomlin: {
    any: ['I am not old. This is flour.', 'If I sneeze, close your eyes.'],
    broken: ['The mill! All right. Nobody sneeze.'],
  },
  hilda: {
    any: ['Hot things look just like cold things. Remember that.', 'I can mend a pot, a plough and a broken heart. The heart costs more.', 'Your wand is crooked. No, no. I like it.'],
    broken: ['You broke a smithy. I am almost impressed. Now put it back.'],
  },
  edwin: {
    any: ['Come back later, child. I have a story. It is still ripening.', 'I know nine hundred stories. In eight of them I am tall.'],
    thanks: ['Did you see her tonight? I wave to her sometimes. It is only polite.'],
    night: ['The stars were closer when I was young. Or I was taller.'],
  },
  bram: {
    any: ['Halt! Who goes … ah, it is you. Go on, go on.', 'I watch the road. The road watches me. So far nobody has won.'],
    thanks: ['I sleep like a stone again. A quiet one.'],
    night: ['Three in the morning and all is well. Except my feet.'],
  },
  osk: {
    any: ['Every bridge wants to be a river. You have to talk it out of it.', 'Stone, stone, little stone. That is the whole secret.'],
    broken: ['Hm. A house is just a bridge that went the wrong way.'],
  },
  nella: {
    any: ['Beds are soft, soup is hot. Mix them up only once.', 'I sweep, the wind sweeps back. We are good friends.'],
    broken: ['The inn! … Well. Now every room has a view.'],
    rain: ['Rain is good for the inn. Everybody suddenly likes my soup.'],
  },
  lise: {
    any: ['Purple is hard to weave. Whoever made your robe had patience.', 'I put one wrong thread in every cloth. So it knows it is loved.'],
    broken: ['My loom! Please. I can make you a scarf. A very long one.'],
  },
  ivo: {
    any: ['This pot leaned left, that one leans right. Together they are straight.', 'Careful, still wet! … Now it has your thumb on it. I will ask more for it.'],
    broken: ['A potter knows this feeling. Crack, and start again. Would you?'],
  },
  greta: {
    any: ['The wheat grows best when you do not stare at it.', 'If a parrot asks you for corn, say no. He has a cousin.'],
    rain: ['Good rain! Bad hair, but good rain.'],
    broken: ['My house lies in the beans! Can you heal it? The beans are fine.'],
  },
  hob: {
    any: ['I moved this hay from there to here. Tomorrow I move it back.', 'Greta is the boss. I am in charge of agreeing.'],
    broken: ['The roof is down. The good news: it is much easier to mend from here.'],
  },
  milla: {
    any: ['Apples! They fell from the tree, but only a little.', 'One for you. Not that one. That one has somebody living in it.'],
    broken: ['Ah. My home is a puzzle now. You like puzzles, yes?'],
  },
  sanna: {
    any: ['A lantern is a small house for a small sun.', 'The lake is never the same colour twice. I checked.'],
    thanks: ['Yours is the third from the left. It winks when you fly past.'],
    broken: ['My house has gone swimming. Would you call it back?'],
  },
  jorrit: {
    any: ['Shh. The fish think I am a tree.', 'It was this big. No. This big. My arms are too short for that fish.'],
    rain: ['Wet from above, wet from below. A fisher’s dream.'],
    broken: ['My house! Well, now it is a raft. I always wanted a raft.'],
  },
  tove: {
    any: ['I smell of smoke, I know. The cats love me.', 'Slow fire, long time. It works for fish, and for people.'],
    broken: ['That was a lot of smoke, even for me.'],
  },
  rolf: {
    any: ['Shh. Not so loud. The trees here repeat things.', 'Did that tree just move? Say no, even if it did.'],
    thanks: ['My own bed! No roots in it. I checked twice.', 'I still burn charcoal. Only by daylight now.'],
  },
  rurik: {
    any: ['I say sorry to every tree. Then I say “timber”.', 'You cut a trunk with one finger? … I need to sit down.'],
    broken: ['My cabin is firewood. Very good firewood. Still, I would like it back.'],
  },
  fenna: {
    any: ['This one helps with a cough. This one makes a cough. Do not mix them up.', 'Walk softly. The mushrooms are gossiping.'],
    broken: ['My house has lain down. Give it some magic, and a kind word.'],
  },
  anselm: {
    any: ['I ring the bell, and everybody looks up. It is the best part of the day.', 'Up here you can see tomorrow’s weather. Today it hides.'],
    night: ['I do not ring at night. Once was enough. They threw a shoe.'],
    broken: ['Fallen? Then we build. That is what the bell always says: again, again.'],
  },
  dorte: {
    any: ['The wind works, I nod. That is a fair trade.', 'Do not call the big wind near my sails. Or do. But let me watch.'],
    broken: ['Oh! Everything turned at once, and then nothing did.'],
  },
};

// Small words around the story
export const STORY = {
  talk: (name) => `E: talk to ${name}`,
  done: 'Well done!',
  haveHat: 'You have the hat',
  secret: 'A lost page of your book!',
  secrets: 'Lost pages',
  gifts: 'Gifts',
  light: 'The light of your wand',
  noLight: 'Some lost pages bring a new light for your wand.',
  ownLight: 'As the spell',
  page: 'Quests',
  hidden: 'Something that comes later',
  follow: 'Show me',
  shown: 'The light shows the way',
  kept: 'Your story is saved by itself, on this computer only.',
  restart: 'Start the story again',
  sure: 'Really? Everything begins anew. Press again.',
  restarted: 'A new story begins.',
  touch: 'E: reach into the purple fire',
  // The hint of a flame at a wrong spell
  flame: {
    ice: 'It hisses and grows. Something very cold might still it.',
    wind: 'It leans and laughs. Only a great wind could take it.',
    fight: 'It shows its teeth. No spell takes this one. Reach into it.',
    early: 'The purple fire does not even look at you. Not yet.',
  },
  out: {
    ice: 'The fire turns to glass, and is gone.',
    wind: 'The storm carries the fire away, still hissing.',
    fight: 'The third fire sinks back into the old stone.',
  },
  gate: 'Far off, a great gate groans and opens.',
  again: 'Fight him again',
};

// Twelve lost pages of her book. clue: stands in the book until it is found
export const SECRET_WORDS = {
  pond: { name: 'The first pond', clue: 'Right where you began. Did you look?', text: 'A frog with a crown. He says he is only visiting.' },
  waterfall: { name: 'Behind the water', clue: 'Where water hides a door', text: 'Somebody painted a hand on this rock. It is as small as yours.' },
  mountain: { name: 'On the roof of the world', clue: 'Higher than the birds', text: 'An old flag. Somebody was here first, and took the easy way down.' },
  lake: { name: 'Under the lake', clue: 'A lake far in the west keeps it', text: 'A pearl as big as a plum. The fish are pretending not to look.' },
  ice: { name: 'The cave of ice', clue: 'Go north, until your nose is cold', text: 'A rose in the ice. It opened one winter, and stayed.' },
  bridge: { name: 'Under the bridge', clue: 'Osk stands on top of it', text: 'Two hearts, cut into the stone. One says “Osk”. One says “bread”.' },
  bell: { name: 'The room of the bell', clue: 'It rings, and nobody looks inside', text: 'A family of mice lives here. They are all a little deaf.' },
  scarecrow: { name: 'The scarecrow’s pocket', clue: 'He waits in a field with open arms', text: 'A love letter from a crow. So he is not very good at his job.' },
  ruin: { name: 'The last knight', clue: 'In the fort that nobody guards', text: 'A helmet, with a nest in it. Now it guards three eggs.' },
  chapel: { name: 'Behind the chapel', clue: 'On the hill, where nobody goes to pray', text: 'A cat asleep on warm stones. She has been here longer than the chapel.' },
  glade: { name: 'The hidden glade', clue: 'Follow what is white, and softly', text: 'Flowers that open in the dark. The deer bows, as to an old friend.' },
  tower: { name: 'The broken tower', clue: 'One tower of the black castle fell', text: 'A drawing of a young king with no horns at all. He is smiling.' },
};

for (const { id, quest, people = {}, secrets = {} } of REGIONS) {
  if (quest) QUEST_WORDS[id] = quest.words;
  for (const [person, { name, chats }] of Object.entries(people)) {
    PEOPLE_NAMES[person] = name;
    CHATS[person] = chats;
  }
  for (const [secret, { name, clue, text }] of Object.entries(secrets)) SECRET_WORDS[secret] = { name, clue, text };
}
