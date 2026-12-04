(function () {
  'use strict';

  const GAME_KEY = 'meme-2048-game-v1';
  const LEADERS_KEY = 'meme-2048-leaders-v1';
  const BEST_KEY = 'meme-2048-best-v1';
  const { clone, spawn, newGame, move, isGameOver } = window.Game2048;
  const names = {
    2: 'база', 4: 'вайб', 8: 'имба', 16: 'слэй',
    32: 'сигма', 64: 'чиназес', 128: 'гигачад', 256: 'разнос',
    512: 'ультра', 1024: 'легенда', 2048: 'финал босс'
  };
  const $ = id => document.getElementById(id);
  const board = $('board');
  const cells = $('cells');
  const tilesLayer = $('tiles');
  const scoreLabel = $('score');
  const bestLabel = $('best');
  const gameOverPanel = $('game-over');
  const recordForm = $('record-form');
  const overMessage = $('over-message');
  const modal = $('leader-modal');
  const undoButton = $('undo');
  const tileNodes = new Map();
  let state = readGame();
  let previous = null;
  let locked = false;
  let recordSaved = Boolean(state.recordSaved);
  let best = readNumber(BEST_KEY);
  let leaders = readLeaders();

  function readJson(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }

  function readNumber(key) {
    const number = Number(localStorage.getItem(key));
    return Number.isFinite(number) && number >= 0 ? number : 0;
  }

  function validGame(data) {
    if (!data || !Array.isArray(data.tiles) || data.tiles.length > 16 ||
        !Number.isSafeInteger(data.score) || data.score < 0 ||
        !Number.isSafeInteger(data.nextId) || data.nextId < 1) return false;
    const positions = new Set();
    const ids = new Set();
    for (const tile of data.tiles) {
      if (!Number.isSafeInteger(tile.id) || !Number.isSafeInteger(tile.row) ||
          !Number.isSafeInteger(tile.col) || !Number.isSafeInteger(tile.value) ||
          tile.row < 0 || tile.row > 3 || tile.col < 0 || tile.col > 3 ||
          tile.value < 2 || (tile.value & (tile.value - 1)) !== 0 ||
          positions.has(`${tile.row},${tile.col}`) || ids.has(tile.id)) return false;
      positions.add(`${tile.row},${tile.col}`);
      ids.add(tile.id);
    }
    return true;
  }

  function readGame() {
    const saved = readJson(GAME_KEY);
    return validGame(saved) ? saved : newGame();
  }

  function readLeaders() {
    const saved = readJson(LEADERS_KEY);
    if (!Array.isArray(saved)) return [];
    return saved.filter(item => item && typeof item.name === 'string' &&
      Number.isFinite(item.score) && typeof item.date === 'string')
      .sort((a, b) => b.score - a.score).slice(0, 10);
  }

  function persist(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      $('storage-warning').hidden = true;
    } catch { $('storage-warning').hidden = false; }
  }

  function saveGame() {
    persist(GAME_KEY, state);
    if (state.score > best) {
      best = state.score;
      persist(BEST_KEY, best);
    }
  }

  function positionTile(node, tile) {
    node.style.left = `calc(${tile.col} * (var(--cell-size) + var(--gap)))`;
    node.style.top = `calc(${tile.row} * (var(--cell-size) + var(--gap)))`;
  }

  function paintTile(node, tile) {
    node.className = `tile tile-${Math.min(tile.value, 2048)}`;
    node.setAttribute('aria-label', `${tile.value}: ${names[tile.value] || 'мем достигнут'}`);
    node.querySelector('.tile-value').textContent = tile.value;
    node.querySelector('.tile-name').textContent = names[tile.value] || 'мем достигнут';
  }

  function makeTile(tile, pop = false) {
    const node = document.createElement('div');
    node.className = 'tile';
    node.setAttribute('role', 'gridcell');
    node.dataset.id = tile.id;
    const value = document.createElement('span');
    value.className = 'tile-value';
    const name = document.createElement('span');
    name.className = 'tile-name';
    node.append(value, name);
    paintTile(node, tile);
    positionTile(node, tile);
    if (pop) node.classList.add('pop');
    tilesLayer.append(node);
    tileNodes.set(tile.id, node);
    return node;
  }

  function renderTiles(popIds = []) {
    const currentIds = new Set(state.tiles.map(tile => tile.id));
    for (const [id, node] of tileNodes) {
      if (!currentIds.has(id)) { node.remove(); tileNodes.delete(id); }
    }
    for (const tile of state.tiles) {
      const node = tileNodes.get(tile.id) || makeTile(tile, popIds.includes(tile.id));
      paintTile(node, tile);
      positionTile(node, tile);
    }
  }

  function renderStatus() {
    scoreLabel.textContent = state.score.toLocaleString('ru-RU');
    bestLabel.textContent = best.toLocaleString('ru-RU');
    undoButton.disabled = !previous || isGameOver(state) || locked;
    const over = isGameOver(state);
    gameOverPanel.hidden = !over;
    $('mobile-controls').hidden = over || !modal.hidden;
    if (over) {
      recordForm.hidden = recordSaved;
      overMessage.textContent = recordSaved
        ? 'Твой рекорд сохранён. Легенда живёт в таблице лидеров.'
        : 'Этот забег стал историей. Запиши результат в таблицу лидеров.';
    }
  }

  function render(popIds = []) {
    renderTiles(popIds);
    renderStatus();
  }

  function animateMove(next, merged) {
    const oldIds = new Set(state.tiles.map(tile => tile.id));
    const nextIds = new Set(next.tiles.map(tile => tile.id));
    for (const tile of next.tiles) {
      const node = tileNodes.get(tile.id);
      if (node) positionTile(node, tile);
    }
    for (const id of oldIds) {
      if (!nextIds.has(id)) {
        const node = tileNodes.get(id);
        if (node) node.classList.add('merging-away');
      }
    }
    window.setTimeout(() => {
      state = next;
      const beforeSpawn = new Set(state.tiles.map(tile => tile.id));
      spawn(state, Math.random() < 0.18 ? 2 : 1);
      const spawned = state.tiles.filter(tile => !beforeSpawn.has(tile.id)).map(tile => tile.id);
      saveGame();
      locked = false;
      render(spawned);
      for (const id of merged) {
        const node = tileNodes.get(id);
        if (node) {
          node.classList.add('merge-pop');
          window.setTimeout(() => node.classList.remove('merge-pop'), 220);
        }
      }
    }, 170);
  }

  function takeTurn(direction) {
    if (locked || isGameOver(state) || !modal.hidden) return;
    const result = move(state, direction);
    if (!result.changed) return;
    previous = clone(state);
    locked = true;
    undoButton.disabled = true;
    animateMove(result.state, result.merged);
  }

  function restart() {
    state = newGame();
    previous = null;
    recordSaved = false;
    locked = false;
    saveGame();
    render(state.tiles.map(tile => tile.id));
  }

  function renderLeaders() {
    const body = $('leader-list');
    body.replaceChildren();
    $('empty-leaders').hidden = leaders.length > 0;
    for (const [index, item] of leaders.entries()) {
      const row = document.createElement('tr');
      for (const text of [String(index + 1).padStart(2, '0'), item.name,
        item.score.toLocaleString('ru-RU'), new Date(item.date).toLocaleDateString('ru-RU')]) {
        const cell = document.createElement('td');
        cell.textContent = text;
        row.append(cell);
      }
      body.append(row);
    }
  }

  function openLeaders() {
    renderLeaders();
    modal.hidden = false;
    document.body.classList.add('viewing-leaders');
    $('mobile-controls').hidden = true;
    $('close-leaders').focus();
  }

  function closeLeaders() {
    modal.hidden = true;
    document.body.classList.remove('viewing-leaders');
    renderStatus();
    $('show-leaders').focus();
  }

  for (let i = 0; i < 16; i++) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.setAttribute('aria-hidden', 'true');
    cells.append(cell);
  }

  for (const value of [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048]) {
    const item = document.createElement('span');
    item.className = `legend-item tile-${value}`;
    item.textContent = `${value} · ${names[value]}`;
    $('legend').append(item);
  }

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !modal.hidden) { closeLeaders(); return; }
    if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select')) return;
    const direction = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[event.key];
    if (direction && modal.hidden) { event.preventDefault(); takeTurn(direction); }
  });
  for (const button of document.querySelectorAll('[data-direction]')) {
    button.addEventListener('click', () => takeTurn(button.dataset.direction));
  }
  undoButton.addEventListener('click', () => {
    if (!previous || locked || isGameOver(state)) return;
    state = previous;
    previous = null;
    saveGame();
    render();
  });
  $('restart').addEventListener('click', restart);
  $('over-restart').addEventListener('click', restart);
  $('show-leaders').addEventListener('click', openLeaders);
  $('close-leaders').addEventListener('click', closeLeaders);
  modal.querySelector('[data-close-modal]').addEventListener('click', closeLeaders);
  recordForm.addEventListener('submit', event => {
    event.preventDefault();
    if (!isGameOver(state) || recordSaved) return;
    const name = $('player-name').value.trim();
    if (!name) return;
    leaders.push({ name, score: state.score, date: new Date().toISOString() });
    leaders.sort((a, b) => b.score - a.score);
    leaders = leaders.slice(0, 10);
    persist(LEADERS_KEY, leaders);
    recordSaved = true;
    state.recordSaved = true;
    saveGame();
    renderStatus();
  });

  saveGame();
  render();
})();
