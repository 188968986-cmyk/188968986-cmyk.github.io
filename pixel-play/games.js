(function () {
  'use strict';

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
})();

