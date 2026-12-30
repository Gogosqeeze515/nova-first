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
    help: 'Commands: help, clear, home, chat, search, code, games, execute404: <account email>, close',
    clear: 'clear', home: 'home', chat: 'chat', search: 'search', code: 'code', games: 'games', close: 'close'
  };
  document.getElementById('command-form').addEventListener('submit', event => {
    event.preventDefault();
    const raw = input.value.trim();
    if (!raw) return;
    print('> ' + raw, 'command-echo');
    input.value = '';
    const match = raw.match(/^execute404:\\s*(.+)$/i);
    if (match) {
      const account = match[1].trim();
      if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(account)) {
        print('Usage: execute404: user@example.com', 'command-error');
        return;
      }
      print('404 OWNER screen requested for ' + account + '.', 'command-echo');
      print('Not applied: secure server-side admin authorization is not configured. No account was changed.', 'command-error');
      return;
    }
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