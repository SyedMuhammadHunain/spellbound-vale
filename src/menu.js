// The round spell icons at the top left, and the name of the chosen one.
import { SPELLS } from './gestures.js';
import { spellIcon } from './icons.js';

export function createMenu(element, onPick) {
  const row = document.createElement('div');
  const name = document.createElement('p');
  row.className = 'row';
  name.className = 'name';
  element.append(row, name);

  const buttons = {};
  for (const [id, spell] of Object.entries(SPELLS)) {
    const button = document.createElement('button');
    button.className = 'spell';
    button.dataset.spell = id;
    button.dataset.name = spell.name;
    button.ariaLabel = spell.name;
    button.tabIndex = -1;
    button.style.setProperty('--color', spell.color);
    button.innerHTML = `${spellIcon(id)}<i class="cooldown"></i><kbd>${spell.key}</kbd>`;
    button.addEventListener('click', () => onPick(id));
    row.append(button);
    buttons[id] = { button, left: 0 };
  }
  let shown = null;

  function flash(button) {
    const { boxShadow } = getComputedStyle(button);
    button.animate([
      { filter: 'brightness(1)', boxShadow },
      { filter: 'brightness(1.8)', boxShadow: '0 0 0 1px #3b230a, 0 0 18px 6px var(--color)', offset: 0.25 },
      { filter: 'brightness(1)', boxShadow },
    ], 450);
  }

  return {
    update(selected, cooldownLeft) {
      if (selected !== shown) {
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
