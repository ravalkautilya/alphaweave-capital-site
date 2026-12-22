/* "Change one thing" picker: one button per card. Without this script every card shows. */
document.querySelectorAll('[data-prompt-picker]').forEach((picker) => {
  const cards = Array.from(picker.querySelectorAll('.pr-card'));
  const bar = document.createElement('div');
  bar.className = 'pr-pick';
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Choose a version of the question');
  const buttons = cards.map((card) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = card.dataset.label;
    button.addEventListener('click', () => show(card));
    bar.append(button);
    return button;
  });
  const show = (chosen) => cards.forEach((card, i) => {
    card.hidden = card !== chosen;
    buttons[i].setAttribute('aria-pressed', String(card === chosen));
  });
  show(cards.find((card) => '#' + card.id === location.hash) || cards[0]);
  picker.before(bar);
  picker.setAttribute('aria-live', 'polite');
});
