/* Conversation picker: a list on wide screens, a menu on phones. Without this script every conversation shows. */
document.querySelectorAll('[data-chats]').forEach((wrap) => {
  const chats = Array.from(wrap.querySelectorAll('.ch-chat'));
  const list = document.createElement('div');
  list.className = 'ch-list';
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', 'Choose a conversation');
  const label = document.createElement('label');
  label.className = 'ch-select';
  label.textContent = 'Choose a conversation';
  const select = document.createElement('select');
  label.append(select);
  const buttons = new Map();
  const groups = new Map();
  chats.forEach((chat) => {
    const name = chat.dataset.group;
    if (!groups.has(name)) {
      const box = document.createElement('div');
      const title = document.createElement('p');
      title.textContent = name;
      box.append(title);
      list.append(box);
      const options = document.createElement('optgroup');
      options.label = name;
      select.append(options);
      groups.set(name, { box, options });
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = chat.dataset.label;
    button.addEventListener('click', () => show(chat, true));
    groups.get(name).box.append(button);
    groups.get(name).options.append(new Option(chat.dataset.label, chat.id));
    buttons.set(chat, button);
    chat.querySelectorAll('.ch-you, .ch-aw').forEach((el, i) => el.style.setProperty('--n', i));
  });
  const show = (chosen, play) => {
    chats.forEach((chat) => {
      chat.hidden = chat !== chosen;
      chat.classList.toggle('ch-play', Boolean(play) && chat === chosen);
      buttons.get(chat).setAttribute('aria-pressed', String(chat === chosen));
    });
    select.value = chosen.id;
  };
  select.addEventListener('change', () => show(document.getElementById(select.value), true));
  const linked = () => chats.find((chat) => '#' + chat.id === location.hash);
  window.addEventListener('hashchange', () => {
    const chat = linked();
    if (chat) { show(chat, true); chat.scrollIntoView(); }
  });
  wrap.prepend(list, label);
  wrap.classList.add('ch-on');
  show(linked() || chats[0]);
});
