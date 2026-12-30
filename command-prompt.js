(() => {
  const dialog = document.getElementById('command-prompt');
  const input = document.getElementById('command-input');
  const output = document.getElementById('command-output');
  const openButton = document.getElementById('command-open');
  if (!dialog || !input || !output || !openButton) return;
  const print = (line, kind = '') => {
    const p = document.createElement('p');
    if (kind) p.className = kind;
    p.textContent = line;
    output.append(p);
    output.scrollTop = output.scrollHeight;
  };
  const open = () => {
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    input.focus();
  };
  openButton.addEventListener('click', open);
  dialog.querySelector('[data-command-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  const commands = {
    help: 'Commands: help, clear, home, chat, search, code, games, close',
    clear: 'clear',
    home: 'home',
    chat: 'chat',
    search: 'search',
    code: 'code',
    games: 'games',
    close: 'close'
  };
  document.getElementById('command-form').addEventListener('submit', event => {
    event.preventDefault();
    const raw = input.value.trim();
    if (!raw) return;
    print('> ' + raw, 'command-echo');
    input.value = '';
    const command = raw.toLowerCase().split(/\\s+/)[0];
    if (!(command in commands)) { print('Unknown command. Type help to see available commands.', 'command-error'); return; }
    if (command === 'clear') { output.replaceChildren(); return; }
    if (command === 'help') { print(commands.help); return; }
    if (command === 'close') { dialog.close(); return; }
    if (command === 'games') { window.location.href = 'games.html'; return; }
    if (command === 'home') { dialog.close(); document.querySelector('[data-home]')?.click(); return; }
    dialog.close();
    document.querySelector('[data-open="' + command + '"]')?.click();
  });
  print('Reepd command prompt ready. Type help to list commands.');
})();