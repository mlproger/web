(function () {
  'use strict';

  function clone(state) {
    return { tiles: state.tiles.map(tile => ({ ...tile })), score: state.score, nextId: state.nextId };
  }

  function emptyCells(tiles) {
    const occupied = new Set(tiles.map(tile => `${tile.row},${tile.col}`));
    const cells = [];
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        if (!occupied.has(`${row},${col}`)) cells.push({ row, col });
      }
    }
    return cells;
  }

  function spawn(state, count = 1, random = Math.random) {
    for (let i = 0; i < count; i++) {
      const empty = emptyCells(state.tiles);
      if (!empty.length) break;
      const cell = empty[Math.floor(random() * empty.length)];
      state.tiles.push({ id: state.nextId++, value: random() < 0.9 ? 2 : 4, ...cell });
    }
    return state;
  }

  function newGame(random = Math.random) {
    return spawn({ tiles: [], score: 0, nextId: 1 }, 2, random);
  }

  function move(state, direction) {
    if (!['left', 'right', 'up', 'down'].includes(direction)) return { state: clone(state), changed: false, merged: [] };
    const next = clone(state);
    const removed = new Set();
    const merged = [];

    for (let line = 0; line < 4; line++) {
      const current = next.tiles.filter(tile =>
        direction === 'left' || direction === 'right' ? tile.row === line : tile.col === line
      );
      current.sort((a, b) => {
        const first = direction === 'left' || direction === 'right' ? a.col : a.row;
        const second = direction === 'left' || direction === 'right' ? b.col : b.row;
        return direction === 'left' || direction === 'up' ? first - second : second - first;
      });

      // По условию лабораторной результат слияния может слиться ещё раз
      // в том же ходе: [4, 4, 4, 4] превращается в [16, 0, 0, 0].
      let mergeHappened;
      do {
        mergeHappened = false;
        for (let index = 0; index < current.length - 1; index++) {
          const tile = current[index];
          const following = current[index + 1];
          if (tile.value !== following.value) continue;
          tile.value *= 2;
          next.score += tile.value;
          removed.add(following.id);
          merged.push(tile.id);
          current.splice(index + 1, 1);
          mergeHappened = true;
        }
      } while (mergeHappened);

      for (let destination = 0; destination < current.length; destination++) {
        const tile = current[destination];
        if (direction === 'left') { tile.row = line; tile.col = destination; }
        if (direction === 'right') { tile.row = line; tile.col = 3 - destination; }
        if (direction === 'up') { tile.row = destination; tile.col = line; }
        if (direction === 'down') { tile.row = 3 - destination; tile.col = line; }
      }
    }
    next.tiles = next.tiles.filter(tile => !removed.has(tile.id));
    const changed = next.score !== state.score || next.tiles.some(tile => {
      const old = state.tiles.find(item => item.id === tile.id);
      return !old || old.row !== tile.row || old.col !== tile.col;
    });
    return { state: next, changed, merged };
  }

  function isGameOver(state) {
    if (state.tiles.length < 16) return false;
    const values = Array.from({ length: 4 }, () => Array(4).fill(0));
    for (const tile of state.tiles) values[tile.row][tile.col] = tile.value;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        if (row < 3 && values[row][col] === values[row + 1][col]) return false;
        if (col < 3 && values[row][col] === values[row][col + 1]) return false;
      }
    }
    return true;
  }

  window.Game2048 = { clone, emptyCells, spawn, newGame, move, isGameOver };
})();
