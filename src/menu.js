// The spell buttons at the top left.
import { SPELLS } from './gestures.js';

export function createMenu(element, onPick) {
  const buttons = {};
  for (const [id, spell] of Object.entries(SPELLS)) {
    const button = document.createElement('button');
    button.className = 'spell';
    button.dataset.spell = id;
    button.tabIndex = -1;
    button.style.setProperty('--color', spell.color);
    button.innerHTML = `<kbd>${spell.key}</kbd><span class="icon">${spell.icon}</span>
      <span>${spell.name}<small>${spell.hint}</small></span><i class="cooldown"></i>`;
    button.addEventListener('click', () => onPick(id));
    element.append(button);
    buttons[id] = { button, cooldown: button.querySelector('.cooldown') };
  }
  return function update(selected, cooldownLeft) {
    for (const [id, { button, cooldown }] of Object.entries(buttons)) {
      button.classList.toggle('selected', id === selected);
      cooldown.style.transform = `scaleX(${cooldownLeft(id)})`;
    }
  };
}
