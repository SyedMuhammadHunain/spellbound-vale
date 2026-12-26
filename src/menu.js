// The seals of the spells at the top left, and the name of the chosen one.
import { SPELLS } from './gestures.js';
import { sealEdge, spellIcon } from './icons.js';

// has(spell): whether she has it yet; the seal of one that she wins later is added at the end, see add.
// onChoose(): another spell is chosen now, by whatever way
export function createMenu(element, onPick, has = () => true, onChoose = () => {}) {
  const row = document.createElement('div');
  const name = document.createElement('p');
  row.className = 'row';
  name.className = 'name';
  element.append(row, name);

  const buttons = {};
  function add(id) {
    if (buttons[id]) return;
    const spell = SPELLS[id];
    const button = document.createElement('button');
    button.className = 'spell';
    button.dataset.spell = id;
    button.dataset.name = spell.name;
    button.ariaLabel = spell.name;
    button.tabIndex = -1;
    button.style.setProperty('--color', spell.color);
    button.innerHTML = `${spellIcon(id)}<i class="cooldown" style="clip-path: ${sealEdge(id)}"></i><kbd>${spell.key}</kbd>`;
    button.addEventListener('click', () => onPick(id));
    row.append(button);
    buttons[id] = { button, left: 0 };
  }
  Object.keys(SPELLS).filter(has).forEach(add);
  let shown = null;

  function flash(button) {
    button.animate([
      { filter: 'brightness(1)' },
      { filter: 'brightness(1.8) drop-shadow(0 0 8px var(--color))', offset: 0.25 },
      { filter: 'brightness(1)' },
    ], 450);
  }

  return {
    add,
    update(selected, cooldownLeft) {
      if (selected !== shown) {
        if (shown) onChoose();
        buttons[shown]?.button.classList.remove('selected');
        buttons[selected].button.classList.add('selected');
        name.textContent = SPELLS[selected].name;
        shown = selected;
      }
      for (const [id, spell] of Object.entries(buttons)) {
        const left = cooldownLeft(id);
        if (left === spell.left) continue;
        if (left === 0) flash(spell.button); // ready again
        spell.left = left;
        spell.button.style.setProperty('--left', left);
      }
    },

    // Not ready yet
    shake(id) {
      const wiggle = [0, -4, 4, -3, 3, 0].map((x) => ({ translate: `${x}px` }));
      buttons[id].button.animate(wiggle, 260);
    },
  };
}
