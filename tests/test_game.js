import test from 'node:test';
import assert from 'node:assert/strict';
import { createBoard, collides, clearLines, rotateMatrix, createGame, transition, movePiece, rotatePiece, hardDrop, tick } from '../frontend/game.js';

test('creates a 10 by 20 empty board', () => {
  const board = createBoard();
  assert.equal(board.length, 20);
  assert.ok(board.every(row => row.length === 10 && row.every(cell => cell === 0)));
});

test('detects walls, floor, and occupied cells as collisions', () => {
  const board = createBoard();
  board[19][4] = 'X';
  assert.equal(collides(board, [[1]], -1, 0), true);
  assert.equal(collides(board, [[1]], 0, 20), true);
  assert.equal(collides(board, [[1]], 4, 19), true);
  assert.equal(collides(board, [[1]], 0, 0), false);
});

test('rotates a matrix clockwise', () => {
  assert.deepEqual(rotateMatrix([[1, 0], [1, 1]]), [[1, 1], [1, 0]]);
});

test('clears full lines and reports exact count', () => {
  const board = createBoard();
  board[18] = Array(10).fill('X');
  board[19] = Array(10).fill('X');
  const result = clearLines(board);
  assert.equal(result.count, 2);
  assert.equal(result.board.length, 20);
  assert.ok(result.board[0].every(cell => cell === 0));
  assert.ok(result.board.slice(2).every(row => row.every(cell => cell === 0)));
});

test('SPA transitions start, pause, resume, and game over cleanly', () => {
  let game = createGame();
  assert.equal(game.state, 'start');
  game = transition(game, 'start');
  assert.equal(game.state, 'playing');
  game = transition(game, 'pause');
  assert.equal(game.state, 'paused');
  game = transition(game, 'resume');
  assert.equal(game.state, 'playing');
  game = transition(game, 'gameover');
  assert.equal(game.state, 'gameover');
  assert.equal(transition(game, 'restart').state, 'playing');
});

test('prevents horizontal movement through a wall', () => {
  const game = transition(createGame(), 'start');
  game.piece = { matrix: [[1]], x: 0, y: 0, type: 'I' };
  assert.equal(movePiece(game, -1, 0), false);
  assert.equal(game.piece.x, 0);
});

test('hard drop locks pieces and clears a completed row with score', () => {
  const game = transition(createGame(), 'start');
  game.board[19] = ['X', 'X', 'X', 'X', 0, 0, 'X', 'X', 'X', 'X'];
  game.piece = { matrix: [[1, 1]], x: 4, y: 0, type: 'O' };
  hardDrop(game);
  assert.equal(game.lines, 1);
  assert.equal(game.score, 138);
  assert.equal(game.board.length, 20);
  assert.ok(game.board[0].every(cell => cell === 0));
  assert.equal(game.state, 'playing');
  assert.ok(game.piece);
});

test('locks a falling piece when it reaches the floor', () => {
  const game = transition(createGame(), 'start');
  game.piece = { matrix: [[1]], x: 0, y: 19, type: 'T' };
  tick(game);
  assert.equal(game.board[19][0], 'T');
  assert.ok(game.piece);
});

test('levels advance every ten cleared lines', () => {
  const game = transition(createGame(), 'start');
  game.lines = 9;
  game.board[19] = ['X', 'X', 'X', 'X', 0, 0, 'X', 'X', 'X', 'X'];
  game.piece = { matrix: [[1, 1]], x: 4, y: 0, type: 'O' };
  hardDrop(game);
  assert.equal(game.lines, 10);
  assert.equal(game.level, 2);
  assert.equal(game.score, 138);
});
