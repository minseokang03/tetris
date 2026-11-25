export const COLS = 10;
export const ROWS = 20;

export const SHAPES = {
  I: [[1, 1, 1, 1]],
  O: [[1, 1], [1, 1]],
  T: [[0, 1, 0], [1, 1, 1]],
  S: [[0, 1, 1], [1, 1, 0]],
  Z: [[1, 1, 0], [0, 1, 1]],
  J: [[1, 0, 0], [1, 1, 1]],
  L: [[0, 0, 1], [1, 1, 1]],
};

const PIECES = Object.keys(SHAPES);
const cloneMatrix = matrix => matrix.map(row => [...row]);

export function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

export function collides(board, matrix, x, y) {
  return matrix.some((row, dy) => row.some((cell, dx) => {
    if (!cell) return false;
    const nx = x + dx;
    const ny = y + dy;
    return nx < 0 || nx >= COLS || ny >= ROWS || (ny >= 0 && board[ny][nx] !== 0);
  }));
}

export function rotateMatrix(matrix) {
  return matrix[0].map((_, x) => matrix.map(row => row[x]).reverse());
}

export function clearLines(board) {
  const remaining = board.filter(row => !row.every(Boolean));
  const count = ROWS - remaining.length;
  return { board: [...Array.from({ length: count }, () => Array(COLS).fill(0)), ...remaining], count };
}

function makePiece(type) {
  const matrix = cloneMatrix(SHAPES[type]);
  return { type, matrix, x: Math.floor((COLS - matrix[0].length) / 2), y: 0 };
}

function nextType() {
  return PIECES[Math.floor(Math.random() * PIECES.length)];
}

function spawn(game) {
  const type = game.next || nextType();
  const piece = makePiece(type);
  game.next = nextType();
  game.piece = piece;
  if (collides(game.board, piece.matrix, piece.x, piece.y)) game.state = 'gameover';
}

export function createGame() {
  return { state: 'start', board: createBoard(), piece: null, next: nextType(), score: 0, level: 1, lines: 0 };
}

export function transition(game, action) {
  if (action === 'restart') {
    const fresh = createGame();
    fresh.state = 'playing';
    spawn(fresh);
    return fresh;
  }
  if (action === 'start' && game.state === 'start') {
    game = { ...game, board: createBoard(), score: 0, level: 1, lines: 0, state: 'playing' };
    spawn(game);
  } else if (action === 'pause' && game.state === 'playing') {
    game.state = 'paused';
  } else if (action === 'resume' && game.state === 'paused') {
    game.state = 'playing';
  } else if (action === 'gameover') {
    game.state = 'gameover';
  }
  return game;
}

export function movePiece(game, dx, dy) {
  const piece = game.piece;
  if (!piece || game.state !== 'playing' || collides(game.board, piece.matrix, piece.x + dx, piece.y + dy)) return false;
  piece.x += dx;
  piece.y += dy;
  return true;
}

export function rotatePiece(game) {
  const piece = game.piece;
  if (!piece || game.state !== 'playing') return false;
  const rotated = rotateMatrix(piece.matrix);
  for (const offset of [0, -1, 1, -2, 2]) {
    if (!collides(game.board, rotated, piece.x + offset, piece.y)) {
      piece.matrix = rotated;
      piece.x += offset;
      return true;
    }
  }
  return false;
}

function lockPiece(game) {
  const { matrix, x, y, type } = game.piece;
  matrix.forEach((row, dy) => row.forEach((cell, dx) => {
    if (cell && y + dy >= 0) game.board[y + dy][x + dx] = type;
  }));
  const result = clearLines(game.board);
  game.board = result.board;
  if (result.count) {
    const points = [0, 100, 300, 500, 800][result.count] || result.count * 200;
    game.lines += result.count;
    game.score += points * game.level;
    game.level = Math.floor(game.lines / 10) + 1;
  }
  spawn(game);
}

export function tick(game) {
  if (game.state !== 'playing' || !game.piece) return;
  if (!movePiece(game, 0, 1)) lockPiece(game);
}

export function softDrop(game) {
  if (movePiece(game, 0, 1)) game.score += 1;
  else if (game.state === 'playing') lockPiece(game);
}

export function hardDrop(game) {
  if (game.state !== 'playing' || !game.piece) return;
  let distance = 0;
  while (movePiece(game, 0, 1)) distance += 1;
  game.score += distance * 2;
  lockPiece(game);
}

export function ghostY(game) {
  if (!game.piece) return 0;
  let y = game.piece.y;
  while (!collides(game.board, game.piece.matrix, game.piece.x, y + 1)) y += 1;
  return y;
}
