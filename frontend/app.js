import { COLS, ROWS, SHAPES, createGame, transition, movePiece, rotatePiece, tick, softDrop, hardDrop, ghostY } from './game.js';

const boardCanvas = document.querySelector('#board');
const boardCtx = boardCanvas.getContext('2d');
const nextCanvas = document.querySelector('#next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const overlay = document.querySelector('#overlay');
const overlayKicker = document.querySelector('#overlay-kicker');
const overlayTitle = document.querySelector('#overlay-title');
const overlayCopy = document.querySelector('#overlay-copy');
const overlayButton = document.querySelector('#overlay-button');
const overlayHint = document.querySelector('#overlay-hint');
const colors = { I: '#62e8ec', O: '#f6cd71', T: '#b28bff', S: '#73e6a4', Z: '#ff7289', J: '#7599ff', L: '#ffab70' };
let game = createGame();
let lastFrame = 0;
let dropElapsed = 0;
let audioEnabled = false;
let audioContext;

function beep(frequency = 440, duration = .055, type = 'sine') {
  if (!audioEnabled) return;
  try {
    audioContext ??= new AudioContext();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(.035, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  } catch { /* Audio is optional; game controls remain available. */ }
}

function drawCell(ctx, x, y, size, color, alpha = 1, inset = 1.5) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(x * size + inset, y * size + inset, size - inset * 2, size - inset * 2);
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  ctx.fillRect(x * size + inset + 1, y * size + inset + 1, size - inset * 2 - 2, Math.max(2, size * .08));
  ctx.fillStyle = 'rgba(0,0,0,.16)';
  ctx.fillRect(x * size + inset, y * size + size * .78, size - inset * 2, size * .13);
  ctx.globalAlpha = 1;
}

function drawBoard() {
  const width = boardCanvas.width;
  const height = boardCanvas.height;
  const cell = width / COLS;
  boardCtx.clearRect(0, 0, width, height);
  boardCtx.fillStyle = '#0b1422';
  boardCtx.fillRect(0, 0, width, height);
  boardCtx.strokeStyle = 'rgba(151,185,215,.075)';
  boardCtx.lineWidth = 1;
  for (let x = 0; x <= COLS; x++) {
    boardCtx.beginPath(); boardCtx.moveTo(x * cell, 0); boardCtx.lineTo(x * cell, height); boardCtx.stroke();
  }
  for (let y = 0; y <= ROWS; y++) {
    boardCtx.beginPath(); boardCtx.moveTo(0, y * cell); boardCtx.lineTo(width, y * cell); boardCtx.stroke();
  }
  game.board.forEach((row, y) => row.forEach((type, x) => {
    if (type) drawCell(boardCtx, x, y, cell, colors[type] || '#71e8eb');
  }));
  if (!game.piece) return;
  const ghost = ghostY(game);
  game.piece.matrix.forEach((row, dy) => row.forEach((value, dx) => {
    if (value && ghost + dy >= 0) drawCell(boardCtx, game.piece.x + dx, ghost + dy, cell, colors[game.piece.type], .20, 2);
  }));
  game.piece.matrix.forEach((row, dy) => row.forEach((value, dx) => {
    if (value && game.piece.y + dy >= 0) drawCell(boardCtx, game.piece.x + dx, game.piece.y + dy, cell, colors[game.piece.type]);
  }));
}

function drawNext() {
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const matrix = SHAPES[game.next];
  if (!matrix) return;
  const cell = 23;
  const width = matrix[0].length * cell;
  const height = matrix.length * cell;
  const startX = (nextCanvas.width - width) / 2;
  const startY = (nextCanvas.height - height) / 2;
  matrix.forEach((row, y) => row.forEach((value, x) => {
    if (!value) return;
    nextCtx.fillStyle = colors[game.next];
    nextCtx.fillRect(startX + x * cell + 1.5, startY + y * cell + 1.5, cell - 3, cell - 3);
    nextCtx.fillStyle = 'rgba(255,255,255,.18)';
    nextCtx.fillRect(startX + x * cell + 3, startY + y * cell + 3, cell - 6, 2);
  }));
  document.querySelector('#next-caption').textContent = `${game.next} BLOCK · QUEUED`;
}

function renderOverlay() {
  const screens = {
    start: ['SYSTEM READY', 'Ready to<br>stack?', '한 번의 움직임이 게임을 시작합니다.', '게임 시작', 'ENTER / SPACE TO START'],
    paused: ['PAUSED', 'Take a<br>breath.', '준비되면 다시 이어서 플레이하세요.', '계속하기', 'P / ESC TO RESUME'],
    gameover: ['RUN COMPLETE', 'Nice<br>try.', `이번 점수는 ${game.score.toLocaleString()}점입니다. 다시 도전해볼까요?`, '다시 시작', 'ENTER / SPACE TO RESTART'],
  };
  const screen = screens[game.state];
  overlay.classList.toggle('hidden', !screen);
  if (screen) {
    [overlayKicker.textContent, overlayTitle.innerHTML, overlayCopy.textContent, overlayButton.querySelector('span').textContent, overlayHint.textContent] = screen;
  }
}

function updateUI() {
  document.querySelector('#score').textContent = String(game.score).padStart(6, '0');
  document.querySelector('#level').textContent = String(game.level).padStart(2, '0');
  document.querySelector('#lines').textContent = String(game.lines).padStart(2, '0');
  const pace = game.level < 3 ? 'CHILL' : game.level < 6 ? 'WARMING UP' : 'FULL SPEED';
  document.querySelector('#pace').textContent = pace;
  document.querySelector('#pace-fill').style.width = `${Math.min(100, 8 + (game.level - 1) * 11)}%`;
  const stateName = { start: 'READY', playing: 'IN PLAY', paused: 'PAUSED', gameover: 'GAME OVER' }[game.state];
  document.querySelector('#state-label').textContent = stateName;
  document.querySelector('#foot-state').textContent = { start: 'WAITING FOR INPUT', playing: 'STACKING IN PROGRESS', paused: 'GAME PAUSED', gameover: 'ROUND COMPLETE' }[game.state];
  document.querySelector('#board-status').textContent = game.state === 'playing' ? `LEVEL ${String(game.level).padStart(2, '0')}` : '10 × 20';
  renderOverlay(); drawBoard(); drawNext();
}

function setState(action) {
  game = transition(game, action);
  dropElapsed = 0;
  updateUI();
}

function begin() {
  setState(game.state === 'gameover' ? 'restart' : 'start');
  beep(620, .08);
}

overlayButton.addEventListener('click', begin);
document.querySelector('#sound-toggle').addEventListener('click', event => {
  audioEnabled = !audioEnabled;
  document.querySelector('#sound-icon').textContent = audioEnabled ? '♫' : '♪';
  event.currentTarget.setAttribute('aria-label', audioEnabled ? '효과음 끄기' : '효과음 켜기');
  beep(660, .08);
});

const handledKeys = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Spacebar', 'a', 'A', 'd', 'D', 'w', 'W', 'x', 'X', 's', 'S', 'p', 'P', 'Escape', 'Enter']);
window.addEventListener('keydown', event => {
  if (!handledKeys.has(event.key)) return;
  event.preventDefault();
  if (game.state === 'start' || game.state === 'gameover') {
    if (['Enter', ' ', 'Spacebar'].includes(event.key)) begin();
    return;
  }
  if (event.key === 'Escape' || event.key === 'p' || event.key === 'P') {
    setState(game.state === 'playing' ? 'pause' : 'resume');
    return;
  }
  if (game.state !== 'playing' || event.repeat && ['ArrowUp', 'w', 'W', 'x', 'X', ' '].includes(event.key)) return;
  if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
    if (movePiece(game, -1, 0)) beep(300);
  } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
    if (movePiece(game, 1, 0)) beep(330);
  } else if (event.key === 'ArrowUp' || event.key === 'w' || event.key === 'W' || event.key === 'x' || event.key === 'X') {
    if (rotatePiece(game)) beep(480);
  } else if (event.key === 'ArrowDown' || event.key === 's' || event.key === 'S') {
    softDrop(game);
  } else if (event.key === ' ' || event.key === 'Spacebar') {
    hardDrop(game); beep(180, .1, 'triangle');
  }
  updateUI();
});

function frame(timestamp) {
  if (!lastFrame) lastFrame = timestamp;
  const delta = Math.min(timestamp - lastFrame, 100);
  lastFrame = timestamp;
  if (game.state === 'playing') {
    dropElapsed += delta;
    const interval = Math.max(90, 850 * Math.pow(.82, game.level - 1));
    if (dropElapsed >= interval) {
      tick(game);
      dropElapsed %= interval;
      updateUI();
    } else drawBoard();
  }
  requestAnimationFrame(frame);
}

updateUI();
requestAnimationFrame(frame);
