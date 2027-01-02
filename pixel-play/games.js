(function () {
  'use strict';

  // Track which game card the player last interacted with so keyboard
  // controls apply to one game at a time.
  var gameOrder = ['memory', 'snake', 'breakout', '2048', 'flappy', 'tetris'];
  var activeGame = 'memory';
  document.querySelectorAll('.game-card').forEach(function (card, index) {
    ['mousedown', 'touchstart'].forEach(function (eventName) {
      card.addEventListener(eventName, function () { activeGame = gameOrder[index]; });
    });
  });

  // ---------- Memory Match ----------
  var MEMORY_EMOJIS = ['🚀', '🌈', '🎮', '⭐', '🎧', '🍩', '⚡', '🌙'];
  var memoryBoard = document.getElementById('memory-board');
  var memoryStatus = document.getElementById('memory-status');
  var memoryMoves = 0;
  var memoryOpen = [];
  var memoryLock = false;
  var memoryMatched = 0;

  function memoryInit() {
    memoryBoard.innerHTML = '';
    memoryMoves = 0;
    memoryOpen = [];
    memoryLock = false;
    memoryMatched = 0;
    memoryStatus.textContent = '0 moves';
    var deck = MEMORY_EMOJIS.concat(MEMORY_EMOJIS);
    deck.sort(function () { return Math.random() - 0.5; });
    deck.forEach(function (emoji) {
      var card = document.createElement('div');
      card.className = 'memory-card';
      card.textContent = emoji;
      card.addEventListener('click', function () { memoryFlip(card, emoji); });
      memoryBoard.appendChild(card);
    });
  }

  function memoryFlip(card, emoji) {
    if (memoryLock || card.classList.contains('up') || card.dataset.matched) return;
    card.classList.add('up');
    memoryOpen.push({ card: card, emoji: emoji });
    if (memoryOpen.length < 2) return;
    memoryMoves++;
    memoryStatus.textContent = memoryMoves + ' moves';
    memoryLock = true;
    var pair = memoryOpen;
    setTimeout(function () {
      if (pair[0].emoji === pair[1].emoji) {
        memoryMatched += 2;
        pair.forEach(function (item) {
          item.card.dataset.matched = '1';
          item.card.style.background = 'linear-gradient(135deg,#22d3ee,#8b5cf6)';
        });
        if (memoryMatched === MEMORY_EMOJIS.length * 2) {
          memoryStatus.textContent = 'Solved in ' + memoryMoves + ' moves!';
        }
      } else {
        pair.forEach(function (item) { item.card.classList.remove('up'); });
      }
      memoryOpen = [];
      memoryLock = false;
    }, 650);
  }

  document.getElementById('memory-restart').addEventListener('click', memoryInit);
  memoryInit();

  // ---------- Snake ----------
  var SNAKE_CELLS = 16;
  var SNAKE_PX = 20;
  var snakeCanvas = document.getElementById('snake-canvas');
  var snakeCtx = snakeCanvas.getContext('2d');
  var snakeStatus = document.getElementById('snake-status');
  var snakeTimer = null;
  var snakeDir = { x: 1, y: 0 };
  var snakeNextDir = { x: 1, y: 0 };
  var snakeFood = { x: 12, y: 8 };
  var snakeBody = [];
  var snakeScore = 0;
  var snakeDead = false;

  function snakeInit() {
    snakeBody = [{ x: 8, y: 8 }, { x: 7, y: 8 }, { x: 6, y: 8 }];
    snakeDir = { x: 1, y: 0 };
    snakeNextDir = { x: 1, y: 0 };
    snakeScore = 0;
    snakeDead = false;
    snakeStatus.textContent = 'Score 0';
    snakePlaceFood();
    if (snakeTimer) clearInterval(snakeTimer);
    snakeTimer = setInterval(snakeTick, 140);
    snakeDraw();
  }

  function snakePlaceFood() {
    do {
      snakeFood = {
        x: Math.floor(Math.random() * SNAKE_CELLS),
        y: Math.floor(Math.random() * SNAKE_CELLS)
      };
    } while (snakeBody.some(function (seg) { return seg.x === snakeFood.x && seg.y === snakeFood.y; }));
  }

  function snakeTick() {
    if (snakeDead) return;
    snakeDir = snakeNextDir;
    var head = { x: snakeBody[0].x + snakeDir.x, y: snakeBody[0].y + snakeDir.y };
    var hitWall = head.x < 0 || head.y < 0 || head.x >= SNAKE_CELLS || head.y >= SNAKE_CELLS;
    var hitSelf = snakeBody.some(function (seg) { return seg.x === head.x && seg.y === head.y; });
    if (hitWall || hitSelf) {
      snakeDead = true;
      clearInterval(snakeTimer);
      snakeStatus.textContent = 'Game over · Score ' + snakeScore;
      snakeDraw();
      return;
    }
    snakeBody.unshift(head);
    if (head.x === snakeFood.x && head.y === snakeFood.y) {
      snakeScore++;
      snakeStatus.textContent = 'Score ' + snakeScore;
      snakePlaceFood();
    } else {
      snakeBody.pop();
    }
    snakeDraw();
  }

  function snakeDraw() {
    snakeCtx.fillStyle = '#0d1126';
    snakeCtx.fillRect(0, 0, snakeCanvas.width, snakeCanvas.height);
    snakeCtx.fillStyle = '#f7f7ff';
    snakeCtx.beginPath();
    snakeCtx.arc(snakeFood.x * SNAKE_PX + SNAKE_PX / 2, snakeFood.y * SNAKE_PX + SNAKE_PX / 2, SNAKE_PX / 2 - 3, 0, Math.PI * 2);
    snakeCtx.fill();
    snakeBody.forEach(function (seg, index) {
      snakeCtx.fillStyle = index === 0 ? '#22d3ee' : '#8b5cf6';
      snakeCtx.fillRect(seg.x * SNAKE_PX + 1, seg.y * SNAKE_PX + 1, SNAKE_PX - 2, SNAKE_PX - 2);
    });
  }

  function snakeSetDir(x, y) {
    if (x === -snakeDir.x && y === -snakeDir.y) return;
    snakeNextDir = { x: x, y: y };
  }

  document.addEventListener('keydown', function (event) {
    if (activeGame !== 'snake') return;
    var key = event.key.toLowerCase();
    if (key === 'arrowup' || key === 'w') { snakeSetDir(0, -1); event.preventDefault(); }
    else if (key === 'arrowdown' || key === 's') { snakeSetDir(0, 1); event.preventDefault(); }
    else if (key === 'arrowleft' || key === 'a') { snakeSetDir(-1, 0); event.preventDefault(); }
    else if (key === 'arrowright' || key === 'd') { snakeSetDir(1, 0); event.preventDefault(); }
  });

  document.querySelectorAll('.touch-controls [data-dir]').forEach(function (button) {
    button.addEventListener('click', function () {
      var dir = button.dataset.dir;
      if (dir === 'up') snakeSetDir(0, -1);
      else if (dir === 'down') snakeSetDir(0, 1);
      else if (dir === 'left') snakeSetDir(-1, 0);
      else if (dir === 'right') snakeSetDir(1, 0);
    });
  });

  document.getElementById('snake-restart').addEventListener('click', snakeInit);
  snakeInit();

  // ---------- Breakout ----------
  var BRICK_ROWS = 5;
  var BRICK_COLS = 8;
  var BRICK_COLORS = ['#8b5cf6', '#6366f1', '#22d3ee', '#f472b6', '#fbbf24'];
  var breakoutCanvas = document.getElementById('breakout-canvas');
  var breakoutCtx = breakoutCanvas.getContext('2d');
  var breakoutStatus = document.getElementById('breakout-status');
  var breakout = null;
  var breakoutKeys = { left: false, right: false };

  function breakoutInit() {
    var paddleW = 80;
    var brickW = (breakoutCanvas.width - 20) / BRICK_COLS;
    var bricks = [];
    for (var row = 0; row < BRICK_ROWS; row++) {
      for (var col = 0; col < BRICK_COLS; col++) {
        bricks.push({
          x: 10 + col * brickW,
          y: 40 + row * 22,
          w: brickW - 4,
          h: 18,
          color: BRICK_COLORS[row],
          alive: true
        });
      }
    }
    breakout = {
      paddleX: breakoutCanvas.width / 2 - paddleW / 2,
      paddleW: paddleW,
      ball: { x: breakoutCanvas.width / 2, y: breakoutCanvas.height - 40, vx: 3, vy: -3 },
      bricks: bricks,
      score: 0,
      lives: 3,
      over: false,
      won: false
    };
    breakoutStatus.textContent = 'Lives 3 · Score 0';
    breakoutLoop();
  }

  function breakoutResetBall() {
    breakout.ball = { x: breakoutCanvas.width / 2, y: breakoutCanvas.height - 40, vx: 3, vy: -3 };
  }

  function breakoutUpdateStatus() {
    breakoutStatus.textContent = 'Lives ' + breakout.lives + ' · Score ' + breakout.score;
  }

  function breakoutLoop() {
    if (!breakout || breakout.over || breakout.won) return;
    var ball = breakout.ball;
    if (breakoutKeys.left) breakout.paddleX -= 6;
    if (breakoutKeys.right) breakout.paddleX += 6;
    breakout.paddleX = Math.max(0, Math.min(breakoutCanvas.width - breakout.paddleW, breakout.paddleX));
    ball.x += ball.vx;
    ball.y += ball.vy;
    if (ball.x < 8 || ball.x > breakoutCanvas.width - 8) ball.vx = -ball.vx;
    if (ball.y < 8) ball.vy = -ball.vy;
    var paddleY = breakoutCanvas.height - 20;
    if (ball.vy > 0 && ball.y >= paddleY - 8 && ball.y <= paddleY + 8 &&
        ball.x >= breakout.paddleX && ball.x <= breakout.paddleX + breakout.paddleW) {
      ball.vy = -ball.vy;
      var hit = (ball.x - (breakout.paddleX + breakout.paddleW / 2)) / (breakout.paddleW / 2);
      ball.vx = hit * 4;
    }
    breakout.bricks.forEach(function (brick) {
      if (!brick.alive) return;
      if (ball.x + 6 > brick.x && ball.x - 6 < brick.x + brick.w &&
          ball.y + 6 > brick.y && ball.y - 6 < brick.y + brick.h) {
        brick.alive = false;
        ball.vy = -ball.vy;
        breakout.score += 10;
        breakoutUpdateStatus();
      }
    });
    if (ball.y > breakoutCanvas.height + 10) {
      breakout.lives--;
      breakoutUpdateStatus();
      if (breakout.lives <= 0) {
        breakout.over = true;
        breakoutStatus.textContent = 'Game over · Score ' + breakout.score;
        breakoutDraw();
        return;
      }
      breakoutResetBall();
    }
    if (breakout.bricks.every(function (brick) { return !brick.alive; })) {
      breakout.won = true;
      breakoutStatus.textContent = 'You win! Score ' + breakout.score;
      breakoutDraw();
      return;
    }
    breakoutDraw();
    requestAnimationFrame(breakoutLoop);
  }

  function breakoutDraw() {
    breakoutCtx.fillStyle = '#0d1126';
    breakoutCtx.fillRect(0, 0, breakoutCanvas.width, breakoutCanvas.height);
    breakout.bricks.forEach(function (brick) {
      if (!brick.alive) return;
      breakoutCtx.fillStyle = brick.color;
      breakoutCtx.fillRect(brick.x, brick.y, brick.w, brick.h);
    });
    breakoutCtx.fillStyle = '#22d3ee';
    breakoutCtx.fillRect(breakout.paddleX, breakoutCanvas.height - 20, breakout.paddleW, 10);
    breakoutCtx.fillStyle = '#f7f7ff';
    breakoutCtx.beginPath();
    breakoutCtx.arc(breakout.ball.x, breakout.ball.y, 6, 0, Math.PI * 2);
    breakoutCtx.fill();
  }

  breakoutCanvas.addEventListener('mousemove', function (event) {
    if (!breakout || breakout.over || breakout.won) return;
    var rect = breakoutCanvas.getBoundingClientRect();
    var scale = breakoutCanvas.width / rect.width;
    breakout.paddleX = Math.max(0, Math.min(breakoutCanvas.width - breakout.paddleW,
      (event.clientX - rect.left) * scale - breakout.paddleW / 2));
  });

  breakoutCanvas.addEventListener('touchmove', function (event) {
    if (!breakout || breakout.over || breakout.won) return;
    event.preventDefault();
    var rect = breakoutCanvas.getBoundingClientRect();
    var scale = breakoutCanvas.width / rect.width;
    var touch = event.touches[0];
    breakout.paddleX = Math.max(0, Math.min(breakoutCanvas.width - breakout.paddleW,
      (touch.clientX - rect.left) * scale - breakout.paddleW / 2));
  }, { passive: false });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'ArrowLeft') breakoutKeys.left = true;
    else if (event.key === 'ArrowRight') breakoutKeys.right = true;
  });

  document.addEventListener('keyup', function (event) {
    if (event.key === 'ArrowLeft') breakoutKeys.left = false;
    else if (event.key === 'ArrowRight') breakoutKeys.right = false;
  });

  document.getElementById('breakout-restart').addEventListener('click', breakoutInit);
  breakoutInit();

  // ---------- 2048 ----------
  var grid2048 = document.getElementById('grid-2048');
  var status2048 = document.getElementById('status-2048');
  var board2048 = [];
  var score2048 = 0;
  var over2048 = false;

  function tile2048Color(value) {
    var colors = { 2: '#2a3152', 4: '#39406b', 8: '#6366f1', 16: '#8b5cf6', 32: '#f472b6', 64: '#fbbf24', 128: '#22d3ee', 256: '#0ea5e9', 512: '#34d399', 1024: '#f97316', 2048: '#ef4444' };
    return colors[value] || '#ef4444';
  }

  function grid2048Init() {
    board2048 = [];
    for (var i = 0; i < 4; i++) board2048.push([0, 0, 0, 0]);
    score2048 = 0;
    over2048 = false;
    status2048.textContent = 'Score 0';
    grid2048.innerHTML = '';
    for (var j = 0; j < 16; j++) {
      var tile = document.createElement('div');
      tile.className = 'tile-2048';
      grid2048.appendChild(tile);
    }
    grid2048Spawn();
    grid2048Spawn();
    grid2048Render();
  }

  function grid2048Spawn() {
    var empty = [];
    board2048.forEach(function (row, r) {
      row.forEach(function (value, c) { if (!value) empty.push([r, c]); });
    });
    if (!empty.length) return;
    var spot = empty[Math.floor(Math.random() * empty.length)];
    board2048[spot[0]][spot[1]] = Math.random() < 0.9 ? 2 : 4;
  }

  function grid2048Render() {
    var tiles = grid2048.children;
    for (var r = 0; r < 4; r++) {
      for (var c = 0; c < 4; c++) {
        var tile = tiles[r * 4 + c];
        var value = board2048[r][c];
        tile.textContent = value || '';
        tile.style.background = value ? tile2048Color(value) : '#20263e';
      }
    }
  }

  function grid2048Slide(row) {
    var filtered = row.filter(function (value) { return value; });
    var result = [];
    var gained = 0;
    var i = 0;
    while (i < filtered.length) {
      if (i + 1 < filtered.length && filtered[i] === filtered[i + 1]) {
        result.push(filtered[i] * 2);
        gained += filtered[i] * 2;
        i += 2;
      } else {
        result.push(filtered[i]);
        i += 1;
      }
    }
    while (result.length < 4) result.push(0);
    return { row: result, gained: gained };
  }

  function grid2048Move(direction) {
    if (over2048) return;
    var before = JSON.stringify(board2048);
    var gained = 0;
    function getLine(index) {
      var line = [];
      for (var i = 0; i < 4; i++) {
        if (direction === 'left') line.push(board2048[index][i]);
        else if (direction === 'right') line.push(board2048[index][3 - i]);
        else if (direction === 'up') line.push(board2048[i][index]);
        else line.push(board2048[3 - i][index]);
      }
      return line;
    }
    function setLine(index, line) {
      for (var i = 0; i < 4; i++) {
        if (direction === 'left') board2048[index][i] = line[i];
        else if (direction === 'right') board2048[index][3 - i] = line[i];
        else if (direction === 'up') board2048[i][index] = line[i];
        else board2048[3 - i][index] = line[i];
      }
    }
    for (var k = 0; k < 4; k++) {
      var result = grid2048Slide(getLine(k));
      gained += result.gained;
      setLine(k, result.row);
    }
    if (JSON.stringify(board2048) === before) return;
    score2048 += gained;
    status2048.textContent = 'Score ' + score2048;
    grid2048Spawn();
    grid2048Render();
    if (!grid2048CanMove()) {
      over2048 = true;
      status2048.textContent = 'Game over · Score ' + score2048;
    }
  }

  function grid2048CanMove() {
    for (var r = 0; r < 4; r++) {
      for (var c = 0; c < 4; c++) {
        var value = board2048[r][c];
        if (!value) return true;
        if (c + 1 < 4 && board2048[r][c + 1] === value) return true;
        if (r + 1 < 4 && board2048[r + 1][c] === value) return true;
      }
    }
    return false;
  }

  document.addEventListener('keydown', function (event) {
    if (activeGame !== '2048') return;
    var key = event.key.toLowerCase();
    if (key === 'arrowup' || key === 'w') { grid2048Move('up'); event.preventDefault(); }
    else if (key === 'arrowdown' || key === 's') { grid2048Move('down'); event.preventDefault(); }
    else if (key === 'arrowleft' || key === 'a') { grid2048Move('left'); event.preventDefault(); }
    else if (key === 'arrowright' || key === 'd') { grid2048Move('right'); event.preventDefault(); }
  });

  document.querySelectorAll('[data-2048]').forEach(function (button) {
    button.addEventListener('click', function () { grid2048Move(button.dataset['2048']); });
  });

  document.getElementById('restart-2048').addEventListener('click', grid2048Init);
  grid2048Init();

  // ---------- Flappy Bird ----------
  var flappyCanvas = document.getElementById('flappy-canvas');
  var flappyCtx = flappyCanvas.getContext('2d');
  var flappyStatus = document.getElementById('flappy-status');
  var flappy = null;

  var FLAPPY_BIRD_X = 80;
  var FLAPPY_GRAVITY = 0.35;
  var FLAPPY_FLAP = -6.5;
  var FLAPPY_PIPE_SPEED = 2.2;
  var FLAPPY_PIPE_GAP = 90;
  var FLAPPY_PIPE_WIDTH = 44;
  var FLAPPY_SPAWN_FRAMES = 90;

  function flappyInit() {
    flappy = {
      state: 'ready',
      birdY: 160,
      velocity: 0,
      pipes: [],
      frame: 0,
      score: 0
    };
    flappyStatus.textContent = 'Tap to start';
    flappyLoop();
  }

  function flappyFlap() {
    if (flappy.state === 'ready') {
      flappy.state = 'play';
      flappyStatus.textContent = 'Score 0';
    }
    if (flappy.state === 'play') flappy.velocity = FLAPPY_FLAP;
    if (flappy.state === 'over') flappyInit();
  }

  function flappyLoop() {
    if (!flappy) return;
    if (flappy.state === 'play') {
      flappy.frame++;
      flappy.velocity += FLAPPY_GRAVITY;
      flappy.birdY += flappy.velocity;
      if (flappy.frame % FLAPPY_SPAWN_FRAMES === 0) {
        var gapTop = 40 + Math.random() * (flappyCanvas.height - FLAPPY_PIPE_GAP - 80);
        flappy.pipes.push({ x: flappyCanvas.width, gapTop: gapTop, scored: false });
      }
      flappy.pipes.forEach(function (pipe) { pipe.x -= FLAPPY_PIPE_SPEED; });
      flappy.pipes = flappy.pipes.filter(function (pipe) { return pipe.x + FLAPPY_PIPE_WIDTH > 0; });
      flappy.pipes.forEach(function (pipe) {
        if (!pipe.scored && pipe.x + FLAPPY_PIPE_WIDTH < FLAPPY_BIRD_X - 12) {
          pipe.scored = true;
          flappy.score++;
          flappyStatus.textContent = 'Score ' + flappy.score;
        }
      });
      var hitPipe = flappy.pipes.some(function (pipe) {
        var inColumn = FLAPPY_BIRD_X + 12 > pipe.x && FLAPPY_BIRD_X - 12 < pipe.x + FLAPPY_PIPE_WIDTH;
        var inGap = flappy.birdY - 12 > pipe.gapTop && flappy.birdY + 12 < pipe.gapTop + FLAPPY_PIPE_GAP;
        return inColumn && !inGap;
      });
      if (hitPipe || flappy.birdY + 12 > flappyCanvas.height || flappy.birdY - 12 < 0) {
        flappy.state = 'over';
        flappyStatus.textContent = 'Game over · Score ' + flappy.score;
      }
    }
    flappyDraw();
    requestAnimationFrame(flappyLoop);
  }

  function flappyDraw() {
    flappyCtx.fillStyle = '#0d1126';
    flappyCtx.fillRect(0, 0, flappyCanvas.width, flappyCanvas.height);
    flappy.pipes.forEach(function (pipe) {
      flappyCtx.fillStyle = '#34d399';
      flappyCtx.fillRect(pipe.x, 0, FLAPPY_PIPE_WIDTH, pipe.gapTop);
      flappyCtx.fillRect(pipe.x, pipe.gapTop + FLAPPY_PIPE_GAP, FLAPPY_PIPE_WIDTH, flappyCanvas.height - pipe.gapTop - FLAPPY_PIPE_GAP);
    });
    var bob = flappy.state === 'ready' ? Math.sin(Date.now() / 200) * 6 : 0;
    flappyCtx.fillStyle = '#fbbf24';
    flappyCtx.beginPath();
    flappyCtx.arc(FLAPPY_BIRD_X, flappy.birdY + bob, 12, 0, Math.PI * 2);
    flappyCtx.fill();
    flappyCtx.fillStyle = '#0d1126';
    flappyCtx.beginPath();
    flappyCtx.arc(FLAPPY_BIRD_X + 5, flappy.birdY + bob - 3, 2.5, 0, Math.PI * 2);
    flappyCtx.fill();
  }

  flappyCanvas.addEventListener('click', flappyFlap);
  flappyCanvas.addEventListener('touchstart', function (event) { event.preventDefault(); flappyFlap(); }, { passive: false });
  document.addEventListener('keydown', function (event) {
    if (activeGame !== 'flappy') return;
    if (event.key === ' ' || event.code === 'Space') { flappyFlap(); event.preventDefault(); }
  });
  document.getElementById('flappy-restart').addEventListener('click', flappyInit);
  flappyInit();

  // ---------- Tetris ----------
  var TET_COLS = 10;
  var TET_ROWS = 20;
  var TET_CELL = 16;
  var TET_OFFSET_X = (320 - TET_COLS * TET_CELL) / 2;
  var tetrisCanvas = document.getElementById('tetris-canvas');
  var tetrisCtx = tetrisCanvas.getContext('2d');
  var tetrisStatus = document.getElementById('tetris-status');
  var tetris = null;
  var tetrisDropTimer = 0;
  var tetrisLastTime = 0;

  var TET_PIECES = [
    { cells: [[0, 1], [1, 1], [2, 1], [3, 1]], color: '#22d3ee' },
    { cells: [[1, 0], [2, 0], [1, 1], [2, 1]], color: '#fbbf24' },
    { cells: [[1, 0], [0, 1], [1, 1], [2, 1]], color: '#8b5cf6' },
    { cells: [[1, 0], [2, 0], [0, 1], [1, 1]], color: '#34d399' },
    { cells: [[0, 0], [1, 0], [1, 1], [2, 1]], color: '#f472b6' },
    { cells: [[0, 0], [0, 1], [1, 1], [2, 1]], color: '#6366f1' },
    { cells: [[2, 0], [0, 1], [1, 1], [2, 1]], color: '#f97316' }
  ];

  function tetrisInit() {
    var board = [];
    for (var r = 0; r < TET_ROWS; r++) {
      var row = [];
      for (var c = 0; c < TET_COLS; c++) row.push(null);
      board.push(row);
    }
    tetris = {
      board: board,
      score: 0,
      lines: 0,
      level: 1,
      over: false,
      piece: null
    };
    tetrisSpawn();
    tetrisStatus.textContent = 'Score 0 · Level 1';
    tetrisLastTime = 0;
    tetrisLoop(performance.now());
  }

  function tetrisSpawn() {
    var template = TET_PIECES[Math.floor(Math.random() * TET_PIECES.length)];
    tetris.piece = { cells: template.cells, color: template.color, x: 3, y: 0 };
    if (tetrisCollides(tetris.piece.cells, tetris.piece.x, tetris.piece.y)) {
      tetris.over = true;
      tetrisStatus.textContent = 'Game over · Score ' + tetris.score;
    }
  }

  function tetrisCollides(cells, x, y) {
    return cells.some(function (cell) {
      var gx = x + cell[0];
      var gy = y + cell[1];
      if (gx < 0 || gx >= TET_COLS || gy >= TET_ROWS) return true;
      if (gy < 0) return false;
      return !!tetris.board[gy][gx];
    });
  }

  function tetrisRotate() {
    if (!tetris || tetris.over) return;
    var rotated = tetris.piece.cells.map(function (cell) { return [cell[1], 3 - cell[0]]; });
    var kicks = [0, -1, 1, -2, 2];
    for (var i = 0; i < kicks.length; i++) {
      if (!tetrisCollides(rotated, tetris.piece.x + kicks[i], tetris.piece.y)) {
        tetris.piece.cells = rotated;
        tetris.piece.x += kicks[i];
        return;
      }
    }
  }

  function tetrisMove(dx) {
    if (!tetris || tetris.over) return;
    if (!tetrisCollides(tetris.piece.cells, tetris.piece.x + dx, tetris.piece.y)) {
      tetris.piece.x += dx;
    }
  }

  function tetrisLock() {
    tetris.piece.cells.forEach(function (cell) {
      var gx = tetris.piece.x + cell[0];
      var gy = tetris.piece.y + cell[1];
      if (gy >= 0 && gy < TET_ROWS && gx >= 0 && gx < TET_COLS) {
        tetris.board[gy][gx] = tetris.piece.color;
      }
    });
    var before = tetris.board.length;
    tetris.board = tetris.board.filter(function (row) { return row.some(function (value) { return !value; }); });
    while (tetris.board.length < before) {
      var emptyRow = [];
      for (var c = 0; c < TET_COLS; c++) emptyRow.push(null);
      tetris.board.unshift(emptyRow);
    }
    var cleared = before - tetris.board.length;
    if (cleared > 0) {
      tetris.lines += cleared;
      var scores = [0, 100, 300, 500, 800];
      tetris.score += scores[cleared] * tetris.level;
      tetris.level = Math.floor(tetris.lines / 10) + 1;
      tetrisStatus.textContent = 'Score ' + tetris.score + ' · Level ' + tetris.level;
    }
    tetrisSpawn();
  }

  function tetrisDropInterval() {
    return Math.max(120, 500 - (tetris.level - 1) * 40);
  }

  function tetrisLoop(time) {
    if (!tetris || tetris.over) return;
    if (!tetrisLastTime) tetrisLastTime = time;
    tetrisDropTimer += time - tetrisLastTime;
    tetrisLastTime = time;
    if (tetrisDropTimer > tetrisDropInterval()) {
      tetrisDropTimer = 0;
      if (!tetrisCollides(tetris.piece.cells, tetris.piece.x, tetris.piece.y + 1)) {
        tetris.piece.y++;
      } else {
        tetrisLock();
      }
    }
    tetrisDraw();
    if (!tetris.over) requestAnimationFrame(tetrisLoop);
  }

  function tetrisDraw() {
    tetrisCtx.fillStyle = '#0d1126';
    tetrisCtx.fillRect(0, 0, tetrisCanvas.width, tetrisCanvas.height);
    tetris.board.forEach(function (row, r) {
      row.forEach(function (value, c) {
        if (!value) return;
        tetrisCtx.fillStyle = value;
        tetrisCtx.fillRect(TET_OFFSET_X + c * TET_CELL + 1, r * TET_CELL + 1, TET_CELL - 2, TET_CELL - 2);
      });
    });
    if (tetris.piece && !tetris.over) {
      tetrisCtx.fillStyle = tetris.piece.color;
      tetris.piece.cells.forEach(function (cell) {
        var gx = tetris.piece.x + cell[0];
        var gy = tetris.piece.y + cell[1];
        if (gy < 0) return;
        tetrisCtx.fillRect(TET_OFFSET_X + gx * TET_CELL + 1, gy * TET_CELL + 1, TET_CELL - 2, TET_CELL - 2);
      });
    }
  }

  document.addEventListener('keydown', function (event) {
    if (activeGame !== 'tetris') return;
    if (!tetris || tetris.over) return;
    if (event.key === 'ArrowLeft') { tetrisMove(-1); event.preventDefault(); }
    else if (event.key === 'ArrowRight') { tetrisMove(1); event.preventDefault(); }
    else if (event.key === 'ArrowDown') {
      if (!tetrisCollides(tetris.piece.cells, tetris.piece.x, tetris.piece.y + 1)) tetris.piece.y++;
      event.preventDefault();
    }
    else if (event.key === 'ArrowUp') { tetrisRotate(); event.preventDefault(); }
  });

  document.querySelectorAll('[data-tetris]').forEach(function (button) {
    button.addEventListener('click', function () {
      var action = button.dataset.tetris;
      if (action === 'left') tetrisMove(-1);
      else if (action === 'right') tetrisMove(1);
      else if (action === 'rotate') tetrisRotate();
      else if (action === 'down' && !tetrisCollides(tetris.piece.cells, tetris.piece.x, tetris.piece.y + 1)) tetris.piece.y++;
    });
  });

  document.getElementById('tetris-restart').addEventListener('click', tetrisInit);
  tetrisInit();
 })();
})();

