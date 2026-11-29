const DIFFICULTIES = {
  beginner: { label: "초급", rows: 9, columns: 9, mines: 10 },
  intermediate: { label: "중급", rows: 16, columns: 16, mines: 40 },
  advanced: { label: "고급", rows: 16, columns: 30, mines: 99 }
};

const elements = {
  board: document.querySelector("#board"),
  difficulty: document.querySelector("#difficulty"),
  flagMode: document.querySelector("#flag-mode"),
  flagModeLabel: document.querySelector("#flag-mode-label"),
  gameStatus: document.querySelector("#game-status"),
  mineCount: document.querySelector("#mine-count"),
  restart: document.querySelector("#restart"),
  resultDetail: document.querySelector("#result-detail"),
  resultIcon: document.querySelector("#result-icon"),
  resultPanel: document.querySelector("#result-panel"),
  resultRestart: document.querySelector("#result-restart"),
  resultTitle: document.querySelector("#result-title"),
  timer: document.querySelector("#timer")
};

const game = {
  difficulty: "beginner",
  cells: [],
  flags: 0,
  openedSafeCells: 0,
  phase: "ready",
  flagMode: false,
  elapsedSeconds: 0,
  startedAt: null,
  timerId: null,
  explodedCellIndex: null
};

function currentSettings() {
  return DIFFICULTIES[game.difficulty];
}

function createCells() {
  const { rows, columns } = currentSettings();
  return Array.from({ length: rows * columns }, (_, index) => ({
    row: Math.floor(index / columns),
    column: index % columns,
    isMine: false,
    adjacentMines: 0,
    isRevealed: false,
    isFlagged: false
  }));
}

function getNeighbors(cell) {
  const { rows, columns } = currentSettings();
  const neighbors = [];
  for (let row = Math.max(0, cell.row - 1); row <= Math.min(rows - 1, cell.row + 1); row += 1) {
    for (let column = Math.max(0, cell.column - 1); column <= Math.min(columns - 1, cell.column + 1); column += 1) {
      if (row !== cell.row || column !== cell.column) {
        neighbors.push(game.cells[row * columns + column]);
      }
    }
  }
  return neighbors;
}

function placeMines(firstCell) {
  const availableCells = game.cells.filter(cell => cell !== firstCell);
  for (let index = availableCells.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [availableCells[index], availableCells[swapIndex]] = [availableCells[swapIndex], availableCells[index]];
  }

  availableCells.slice(0, currentSettings().mines).forEach(cell => {
    cell.isMine = true;
  });

  game.cells.forEach(cell => {
    cell.adjacentMines = getNeighbors(cell).filter(neighbor => neighbor.isMine).length;
  });
}

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function getElapsedSeconds() {
  if (game.startedAt === null) return game.elapsedSeconds;
  return Math.floor((Date.now() - game.startedAt) / 1000);
}

function updateTimer() {
  game.elapsedSeconds = getElapsedSeconds();
  elements.timer.textContent = formatTime(game.elapsedSeconds);
}

function startTimer() {
  if (game.startedAt !== null) return;
  game.startedAt = Date.now();
  game.timerId = window.setInterval(updateTimer, 250);
}

function stopTimer() {
  if (game.timerId !== null) {
    window.clearInterval(game.timerId);
    game.timerId = null;
  }
  if (game.startedAt !== null) {
    updateTimer();
    game.startedAt = null;
  }
}

function formatMineCount(count) {
  return count < 0 ? `-${String(Math.abs(count)).padStart(2, "0")}` : String(count).padStart(3, "0");
}

function describeCell(cell) {
  const position = `행 ${cell.row + 1}, 열 ${cell.column + 1}`;
  if (cell.isFlagged && !cell.isRevealed) return `${position}, 깃발 표시`;
  if (!cell.isRevealed) return `${position}, 닫힌 칸`;
  if (cell.isMine) return `${position}, 지뢰`;
  if (cell.adjacentMines > 0) return `${position}, 인접 지뢰 ${cell.adjacentMines}개`;
  return `${position}, 빈 칸`;
}

function renderCell(cell, index) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "cell";
  button.dataset.index = String(index);
  button.setAttribute("aria-label", describeCell(cell));
  button.setAttribute("aria-rowindex", String(cell.row + 1));
  button.setAttribute("aria-colindex", String(cell.column + 1));

  if (cell.isRevealed) {
    button.classList.add("cell--revealed");
    if (cell.isMine) {
      button.classList.add("cell--mine");
      if (index === game.explodedCellIndex) button.classList.add("cell--exploded");
      button.textContent = "✹";
    } else if (cell.adjacentMines > 0) {
      button.classList.add(`number-${cell.adjacentMines}`);
      button.textContent = String(cell.adjacentMines);
    }
  } else if (cell.isFlagged) {
    button.classList.add("cell--flagged");
    if (game.phase === "lost" && !cell.isMine) button.classList.add("cell--wrong-flag");
    button.textContent = "⚑";
  }

  return button;
}

function render() {
  const settings = currentSettings();
  const activeCell = document.activeElement instanceof Element
    ? document.activeElement.closest(".cell[data-index]")
    : null;
  const activeCellIndex = activeCell && elements.board.contains(activeCell) ? activeCell.dataset.index : null;
  elements.board.style.setProperty("--columns", String(settings.columns));
  elements.board.setAttribute("aria-label", `${settings.label}, ${settings.rows}행 ${settings.columns}열, 지뢰 ${settings.mines}개`);
  elements.board.replaceChildren(...game.cells.map(renderCell));
  elements.mineCount.textContent = formatMineCount(settings.mines - game.flags);
  elements.timer.textContent = formatTime(game.elapsedSeconds);
  elements.flagMode.setAttribute("aria-pressed", String(game.flagMode));
  elements.flagModeLabel.textContent = game.flagMode ? "깃발 모드 켜짐" : "깃발 모드 꺼짐";
  if (activeCellIndex !== null) {
    elements.board.querySelector(`[data-index="${activeCellIndex}"]`)?.focus({ preventScroll: true });
  }
}

function setStatus(message) {
  elements.gameStatus.textContent = message;
}

function beginGame(firstCell) {
  placeMines(firstCell);
  game.phase = "playing";
  startTimer();
  setStatus(`${currentSettings().label} 게임 진행 중`);
}

function openSafeCells(startCell) {
  const queue = [startCell];
  const queued = new Set([startCell]);

  while (queue.length > 0) {
    const cell = queue.shift();
    if (cell.isRevealed || cell.isFlagged || cell.isMine) continue;

    cell.isRevealed = true;
    game.openedSafeCells += 1;
    if (cell.adjacentMines !== 0) continue;

    getNeighbors(cell).forEach(neighbor => {
      if (!neighbor.isRevealed && !neighbor.isFlagged && !neighbor.isMine && !queued.has(neighbor)) {
        queued.add(neighbor);
        queue.push(neighbor);
      }
    });
  }
}

function revealCell(cell, index) {
  if (game.phase === "won" || game.phase === "lost" || cell.isRevealed || cell.isFlagged) return;
  if (game.phase === "ready") beginGame(cell);

  if (cell.isMine) {
    finishGame("lost", index);
    return;
  }

  openSafeCells(cell);
  if (game.openedSafeCells === game.cells.length - currentSettings().mines) {
    finishGame("won");
    return;
  }

  render();
}

function toggleFlag(cell) {
  if (game.phase === "won" || game.phase === "lost" || cell.isRevealed) return;
  cell.isFlagged = !cell.isFlagged;
  game.flags += cell.isFlagged ? 1 : -1;
  render();
}

function finishGame(result, explodedCellIndex = null) {
  game.phase = result;
  game.explodedCellIndex = explodedCellIndex;
  stopTimer();

  if (result === "won") {
    elements.resultPanel.className = "result-panel result-panel--won";
    elements.resultTitle.textContent = "깔끔한 승리!";
    elements.resultIcon.textContent = "✦";
    elements.resultDetail.textContent = `${currentSettings().label} · ${formatTime(game.elapsedSeconds)}에 모든 안전한 칸을 열었습니다.`;
    setStatus("모든 안전한 칸을 열었습니다.");
  } else {
    game.cells.forEach(cell => {
      if (cell.isMine) cell.isRevealed = true;
    });
    elements.resultPanel.className = "result-panel result-panel--lost";
    elements.resultTitle.textContent = "지뢰를 밟았습니다";
    elements.resultIcon.textContent = "!";
    elements.resultDetail.textContent = `${currentSettings().label} · ${formatTime(game.elapsedSeconds)} 플레이`;
    setStatus("게임 종료 — 지뢰 위치를 확인하고 다시 도전하세요.");
  }

  elements.resultPanel.hidden = false;
  render();
  elements.resultRestart.focus();
}

function startNewGame() {
  const selectedDifficulty = elements.difficulty.value;
  if (!Object.hasOwn(DIFFICULTIES, selectedDifficulty)) {
    throw new Error(`Unknown difficulty: ${selectedDifficulty}`);
  }

  stopTimer();
  game.difficulty = selectedDifficulty;
  game.cells = createCells();
  game.flags = 0;
  game.openedSafeCells = 0;
  game.phase = "ready";
  game.flagMode = false;
  game.elapsedSeconds = 0;
  game.startedAt = null;
  game.explodedCellIndex = null;
  elements.flagModeLabel.textContent = "깃발 모드 꺼짐";
  elements.flagMode.setAttribute("aria-pressed", "false");
  elements.resultPanel.hidden = true;
  elements.resultPanel.className = "result-panel";
  setStatus("칸을 열어 게임을 시작하세요.");
  render();
}

function getCellFromEvent(event) {
  if (!(event.target instanceof Element)) return null;
  const button = event.target.closest(".cell[data-index]");
  if (!button || !elements.board.contains(button)) return null;
  const index = Number(button.dataset.index);
  return Number.isInteger(index) ? { cell: game.cells[index], index } : null;
}

elements.board.addEventListener("click", event => {
  const target = getCellFromEvent(event);
  if (!target) return;
  if (game.flagMode) {
    toggleFlag(target.cell);
  } else {
    revealCell(target.cell, target.index);
  }
});

elements.board.addEventListener("contextmenu", event => {
  const target = getCellFromEvent(event);
  if (!target) return;
  event.preventDefault();
  toggleFlag(target.cell);
});

elements.board.addEventListener("keydown", event => {
  if (event.key.toLowerCase() !== "f") return;
  const target = getCellFromEvent(event);
  if (!target) return;
  event.preventDefault();
  toggleFlag(target.cell);
});

elements.difficulty.addEventListener("change", startNewGame);
elements.restart.addEventListener("click", startNewGame);
elements.resultRestart.addEventListener("click", startNewGame);
elements.flagMode.addEventListener("click", () => {
  if (game.phase === "won" || game.phase === "lost") return;
  game.flagMode = !game.flagMode;
  render();
});

elements.difficulty.value = game.difficulty;
startNewGame();
