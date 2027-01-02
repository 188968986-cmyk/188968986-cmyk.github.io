(function () {
  'use strict';

  // ---------- shared helpers ----------
  var audioCtx = null;
  function beep(freq, duration, type) {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (e) { /* audio unsupported */ }
  }

  function makeParticles() {
    var list = [];
    return {
      list: list,
      burst: function (x, y, color, count) {
        for (var i = 0; i < count; i++) {
          var angle = Math.random() * Math.PI * 2;
          var speed = 1 + Math.random() * 3;
          list.push({ x: x, y: y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, color: color, size: 2 + Math.random() * 3 });
        }
      },
      update: function () {
        for (var i = list.length - 1; i >= 0; i--) {
          var p = list[i];
          p.x += p.vx; p.y += p.vy; p.vy += 0.08; p.life -= 0.03;
          if (p.life <= 0) list.splice(i, 1);
        }
      },
      draw: function (ctx) {
        list.forEach(function (p) {
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x, p.y, p.size, p.size);
          ctx.globalAlpha = 1;
        });
      }
    };
  }

  // ---------- profile & membership ----------
  var PROFILE_KEY = 'pixelProfile';
  var LEADERBOARD_KEY = 'pixelLeaderboard';
var GLOBAL_LB_ENDPOINT = 'https://webhook.site/ec577e48-a764-4cec-96db-707fa304464f';
  var GLOBAL_LB_READ_URL = 'https://webhook.site/token/ec577e48-a764-4cec-96db-707fa304464f/requests?per_page=100&sorting=latest';
  var GLOBAL_LB_CACHE_KEY = 'pixelGlobalLbCache';
  var lbScope = 'local';
  var AVATAR_PRESETS = ['🦊', '🐼', '🦁', '🐸', '🦉', '🐙', '🦄', '🐳'];
  var GAMES_META = {
    memory: { label: 'Memory Match', lowerIsBetter: true, unit: 'moves' },
    snake: { label: 'Snake', unit: 'pts' },
    breakout: { label: 'Breakout', unit: 'pts' },
    '2048': { label: '2048', unit: 'pts' },
    flappy: { label: 'Flappy Bird', unit: 'pts' },
    tetris: { label: 'Tetris', unit: 'pts' }
  };

  function getProfile() {
    try {
      var p = JSON.parse(localStorage.getItem(PROFILE_KEY));
      if (p && p.name) return p;
    } catch (e) { /* fall through */ }
    return { name: 'Player', avatar: AVATAR_PRESETS[0] };
  }
  function saveProfile(p) { localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); }
  function isMember() {
    try {
      var m = JSON.parse(localStorage.getItem('pixelMembership'));
      return !!(m && m.expiresAt > Date.now());
    } catch (e) { return false; }
  }

  function getLeaderboard() {
    try { return JSON.parse(localStorage.getItem(LEADERBOARD_KEY)) || {}; } catch (e) { return {}; }
  }
  function recordScore(game, score) {
    if (score == null || score <= 0) return;
    var lb = getLeaderboard();
    var list = lb[game] || [];
    var p = getProfile();
    list.push({ name: p.name, avatar: p.avatar, score: score, date: Date.now() });
    var meta = GAMES_META[game] || {};
    list.sort(function (a, b) { return meta.lowerIsBetter ? a.score - b.score : b.score - a.score; });
    lb[game] = list.slice(0, 10);
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(lb));
    pushGlobalScore(game, score, p);
    renderLeaderboard();
  }

function getGlobalCache() {
    try { return JSON.parse(localStorage.getItem(GLOBAL_LB_CACHE_KEY)) || {}; } catch (e) { return {}; }
  }
  function pushGlobalScore(game, score, p) {
    try {
      var avatar = (p.avatar && p.avatar.length <= 100) ? p.avatar : '';
      var body = JSON.stringify({ type: 'score', game: game, name: p.name, avatar: avatar, score: score, date: Date.now() });
      fetch(GLOBAL_LB_ENDPOINT, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: body }).catch(function () {});
    } catch (e) { /* ignore network errors */ }
  }
function fetchGlobalLeaderboard(cb) {
    var proxies = [
      'https://api.allorigins.win/get?url=',
      'https://api.codetabs.com/v1/proxy?quest='
    ];
    function parsePayload(wrapper) {
      var text = wrapper && wrapper.contents !== undefined ? wrapper.contents : JSON.stringify(wrapper);
      return JSON.parse(text);
    }
    function tryProxy(i) {
      if (i >= proxies.length) { cb(getGlobalCache()); return; }
      fetch(proxies[i] + encodeURIComponent(GLOBAL_LB_READ_URL))
        .then(function (r) { if (!r.ok) throw new Error('proxy status ' + r.status); return r.json(); })
        .then(function (wrapper) {
          var data = parsePayload(wrapper);
          var requests = data.data || [];
          var out = {};
          for (var k = 0; k < requests.length; k++) {
            var content = requests[k].content || '';
            try {
              var e = JSON.parse(content);
              if (e && e.type === 'score' && e.game && e.name && GAMES_META[e.game]) {
                if (e.name === 'TestBot' || e.name === 'CorsCheck' || e.name === 'VerificationBot') continue;
                (out[e.game] = out[e.game] || []).push(e);
              }
            } catch (err) { /* skip non-score payloads such as payment webhooks */ }
          }
          Object.keys(out).forEach(function (game) {
            var meta = GAMES_META[game] || {};
            out[game].sort(function (a, b) { return meta.lowerIsBetter ? a.score - b.score : b.score - a.score; });
            out[game] = out[game].slice(0, 10);
          });
          localStorage.setItem(GLOBAL_LB_CACHE_KEY, JSON.stringify(out));
          cb(out);
        })
        .catch(function () { tryProxy(i + 1); });
    }
    tryProxy(0);
  }
  function escapeHtml(s) {
    var map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(s).replace(/[&<>"']/g, function (ch) { return map[ch]; });
  }
  function lbRowsHtml(entries, meta) {
    return entries.map(function (entry, index) {
      var avatarHtml = entry.avatar && entry.avatar.indexOf('data:') === 0
        ? '<img src="' + escapeHtml(entry.avatar) + '" alt="avatar">'
        : escapeHtml(entry.avatar || '\u{1F3AE}');
      var date = entry.date ? new Date(entry.date).toLocaleDateString() : '';
      return '<div class="lb-row"><span class="rank">#' + (index + 1) + '</span>' +
        '<span class="avatar">' + avatarHtml + '</span>' +
        '<span class="who"><span class="nm">' + escapeHtml(entry.name) + '</span><span class="dt">' + date + '</span></span>' +
        '<span class="pts">' + entry.score + ' ' + meta.unit + '</span></div>';
    }).join('');
  }
  function renderScopeBar(tabsEl) {
    var bar = document.getElementById('lb-scope');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'lb-scope';
      bar.className = 'lb-scope';
      tabsEl.parentNode.insertBefore(bar, tabsEl);
    }
    bar.innerHTML = '<button class="button secondary' + (lbScope === 'local' ? ' active' : '') + '" data-scope="local" type="button">This device</button>' +
      '<button class="button secondary' + (lbScope === 'global' ? ' active' : '') + '" data-scope="global" type="button">Global</button>';
    bar.querySelectorAll('[data-scope]').forEach(function (btn) {
      btn.addEventListener('click', function () { lbScope = btn.dataset.scope; renderLeaderboard(); });
    });
  }

  function renderAvatar(el, profile) {
    if (profile.avatar && profile.avatar.indexOf('data:') === 0) {
      el.innerHTML = '<img src="' + profile.avatar + '" alt="avatar">';
    } else {
      el.textContent = profile.avatar || '🦊';
    }
  }

  function renderProfileBar() {
    var p = getProfile();
    renderAvatar(document.getElementById('profile-avatar'), p);
    document.getElementById('profile-name').textContent = p.name;
    var pill = document.getElementById('member-pill');
    if (isMember()) {
      pill.className = 'status-pill on';
      pill.textContent = '● Member active';
      document.getElementById('profile-sub').textContent = 'Unlocked all arcade games';
    } else {
      pill.className = 'status-pill off';
      pill.textContent = '● Members only';
      document.getElementById('profile-sub').textContent = 'Get a membership to play';
    }
  }

  var lbCurrent = 'memory';
  function renderLeaderboard() {
    var tabs = document.getElementById('lb-tabs');
    var listEl = document.getElementById('lb-list');
    tabs.innerHTML = Object.keys(GAMES_META).map(function (game) {
      return '<button class="button secondary' + (game === lbCurrent ? ' active' : '') + '" data-lb="' + game + '" type="button">' + GAMES_META[game].label + '</button>';
    }).join('');
    tabs.querySelectorAll('[data-lb]').forEach(function (btn) {
      btn.addEventListener('click', function () { lbCurrent = btn.dataset.lb; renderLeaderboard(); });
    });
var meta = GAMES_META[lbCurrent];
    renderScopeBar(tabs);
    if (lbScope === 'global') {
      var game = lbCurrent;
      var cached = getGlobalCache()[game] || [];
      if (cached.length) { listEl.innerHTML = lbRowsHtml(cached, meta); }
      else {
        listEl.innerHTML = '<div class="lb-empty">Loading global scores...</div>';
        fetchGlobalLeaderboard(function (all) {
          if (lbScope !== 'global' || lbCurrent !== game) return;
          var fresh = all[game] || [];
          listEl.innerHTML = fresh.length ? lbRowsHtml(fresh, meta) : '<div class="lb-empty">No global scores yet for ' + meta.label + '. Play as a member to claim the top spot.</div>';
        });
      }
      return;
    }
    var entries = (getLeaderboard()[lbCurrent] || []);
    if (!entries.length) {
      listEl.innerHTML = '<div class="lb-empty">No scores yet for ' + meta.label + '. Play as a member to claim the top spot.</div>';
      return;
    }
    listEl.innerHTML = entries.map(function (entry, index) {
      var avatarHtml = entry.avatar && entry.avatar.indexOf('data:') === 0
        ? '<img src="' + entry.avatar + '" alt="avatar">'
        : (entry.avatar || '🦊');
      var date = entry.date ? new Date(entry.date).toLocaleDateString() : '';
      return '<div class="lb-row"><span class="rank">#' + (index + 1) + '</span>' +
        '<span class="avatar">' + avatarHtml + '</span>' +
        '<span class="who"><span class="nm">' + entry.name + '</span><span class="dt">' + date + '</span></span>' +
        '<span class="pts">' + entry.score + ' ' + meta.unit + '</span></div>';
    }).join('');
  }

  // profile modal
  var modal = document.getElementById('profile-modal');
  var nameInput = document.getElementById('profile-name-input');
  var avatarOpts = document.getElementById('avatar-opts');
  var selectedAvatar = AVATAR_PRESETS[0];

  function openProfileModal() {
    var p = getProfile();
    nameInput.value = p.name;
    selectedAvatar = p.avatar;
    avatarOpts.innerHTML = AVATAR_PRESETS.map(function (emoji) {
      return '<div class="avatar-opt' + (emoji === selectedAvatar ? ' sel' : '') + '" data-emoji="' + emoji + '">' + emoji + '</div>';
    }).join('');
    avatarOpts.querySelectorAll('[data-emoji]').forEach(function (opt) {
      opt.addEventListener('click', function () {
        selectedAvatar = opt.dataset.emoji;
        avatarOpts.querySelectorAll('.avatar-opt').forEach(function (o) { o.classList.remove('sel'); });
        opt.classList.add('sel');
      });
    });
    modal.hidden = false;
  }
  function closeProfileModal() { modal.hidden = true; }

  document.getElementById('edit-profile').addEventListener('click', openProfileModal);
  document.getElementById('profile-cancel').addEventListener('click', closeProfileModal);
  document.getElementById('profile-save').addEventListener('click', function () {
    var name = nameInput.value.trim() || 'Player';
    var avatar = selectedAvatar;
    var upload = document.getElementById('avatar-upload');
    if (upload.files && upload.files[0]) {
      var reader = new FileReader();
      reader.onload = function (e) {
        saveProfile({ name: name, avatar: e.target.result });
        closeProfileModal(); renderProfileBar();
      };
      reader.readAsDataURL(upload.files[0]);
    } else {
      saveProfile({ name: name, avatar: avatar });
      closeProfileModal(); renderProfileBar();
    }
  });

  function applyLocks() {
    document.querySelectorAll('.arcade-card').forEach(function (card) {
      var overlay = document.createElement('div');
      overlay.className = 'lock-overlay';
      overlay.innerHTML = '<div class="lock-icon">🔒</div><p>This game is for PixelPlay members. Unlock all six games with one annual plan.</p><a class="button" href="purchase.html">Get membership</a>';
      card.appendChild(overlay);
    });
  }

  // Track which game card the player last touched so keyboard controls
  // drive one game at a time.
  var gameOrder = ['memory', 'snake', 'breakout', '2048', 'flappy', 'tetris'];
  var activeGame = 'memory';
  document.querySelectorAll('.arcade-card').forEach(function (card, index) {
    ['mousedown', 'touchstart'].forEach(function (eventName) {
      card.addEventListener(eventName, function () { activeGame = gameOrder[index]; });
    });
    card.addEventListener('mousemove', function (event) {
      var rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', ((event.clientX - rect.left) / rect.width) * 100 + '%');
      card.style.setProperty('--my', ((event.clientY - rect.top) / rect.height) * 100 + '%');
    });
  });

  // ---------- Memory Match ----------
  var MEMORY_EMOJIS = ['\u{1F680}', '\u{1F308}', '\u{1F3AE}', '\u2B50', '\u{1F3A7}', '\u{1F369}', '\u26A1', '\u{1F319}'];
  var memoryBoard = document.getElementById('memory-board');
  var memoryStatus = document.getElementById('memory-status');
  var memoryMoves = 0, memoryOpen = [], memoryLock = false, memoryMatched = 0;

  function memoryInit() {
    memoryBoard.innerHTML = '';
    memoryMoves = 0; memoryOpen = []; memoryLock = false; memoryMatched = 0;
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
    beep(520, 0.08, 'triangle');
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
        beep(760, 0.12, 'sine');
        pair.forEach(function (item) {
          item.card.dataset.matched = '1';
          item.card.classList.add('matched');
        });
        if (memoryMatched === MEMORY_EMOJIS.length * 2) {
          memoryStatus.textContent = 'Solved in ' + memoryMoves + ' moves!';
          beep(980, 0.2, 'sine');
          recordScore('memory', memoryMoves);
        }
      } else {
        beep(300, 0.1, 'square');
        pair.forEach(function (item) { item.card.classList.remove('up'); });
      }
      memoryOpen = [];
      memoryLock = false;
    }, 650);
  }

  document.getElementById('memory-restart').addEventListener('click', memoryInit);

  // ---------- Snake ----------
  var SNAKE_CELLS = 16, SNAKE_PX = 20;
  var snakeCanvas = document.getElementById('snake-canvas');
  var snakeCtx = snakeCanvas.getContext('2d');
  var snakeStatus = document.getElementById('snake-status');
  var snakeTimer = null, snakeDir = { x: 1, y: 0 }, snakeNextDir = { x: 1, y: 0 };
  var snakeFood = { x: 12, y: 8 }, snakeBody = [], snakeScore = 0, snakeDead = false;
  var snakeParticles = makeParticles();

  function snakeInit() {
    snakeBody = [{ x: 8, y: 8 }, { x: 7, y: 8 }, { x: 6, y: 8 }];
    snakeDir = { x: 1, y: 0 }; snakeNextDir = { x: 1, y: 0 };
    snakeScore = 0; snakeDead = false;
    snakeStatus.textContent = 'Score 0';
    snakePlaceFood();
    if (snakeTimer) clearInterval(snakeTimer);
    snakeTimer = setInterval(snakeTick, 130);
  }

  function snakePlaceFood() {
    do {
      snakeFood = { x: Math.floor(Math.random() * SNAKE_CELLS), y: Math.floor(Math.random() * SNAKE_CELLS) };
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
      beep(180, 0.25, 'sawtooth');
      snakeStatus.textContent = 'Game over · Score ' + snakeScore;
      recordScore('snake', snakeScore);
      return;
    }
    snakeBody.unshift(head);
    if (head.x === snakeFood.x && head.y === snakeFood.y) {
      snakeScore++;
      beep(660, 0.08, 'triangle');
      snakeParticles.burst(head.x * SNAKE_PX + 10, head.y * SNAKE_PX + 10, '#f472b6', 10);
      snakeStatus.textContent = 'Score ' + snakeScore;
      snakePlaceFood();
    } else {
      snakeBody.pop();
    }
  }

  function snakeDraw() {
    snakeCtx.fillStyle = '#0b0f22';
    snakeCtx.fillRect(0, 0, snakeCanvas.width, snakeCanvas.height);
    snakeCtx.strokeStyle = '#ffffff08';
    for (var g = 1; g < SNAKE_CELLS; g++) {
      snakeCtx.beginPath(); snakeCtx.moveTo(g * SNAKE_PX, 0); snakeCtx.lineTo(g * SNAKE_PX, snakeCanvas.height); snakeCtx.stroke();
      snakeCtx.beginPath(); snakeCtx.moveTo(0, g * SNAKE_PX); snakeCtx.lineTo(snakeCanvas.width, g * SNAKE_PX); snakeCtx.stroke();
    }
    var pulse = 1 + Math.sin(Date.now() / 150) * 0.15;
    snakeCtx.fillStyle = '#f472b6';
    snakeCtx.beginPath();
    snakeCtx.arc(snakeFood.x * SNAKE_PX + 10, snakeFood.y * SNAKE_PX + 10, (SNAKE_PX / 2 - 3) * pulse, 0, Math.PI * 2);
    snakeCtx.fill();
    snakeBody.forEach(function (seg, index) {
      var t = index / Math.max(1, snakeBody.length - 1);
      snakeCtx.fillStyle = index === 0 ? '#22d3ee' : 'rgba(139,92,246,' + (1 - t * 0.6) + ')';
      var pad = index === 0 ? 1 : 2;
      snakeCtx.beginPath();
      snakeCtx.roundRect(seg.x * SNAKE_PX + pad, seg.y * SNAKE_PX + pad, SNAKE_PX - pad * 2, SNAKE_PX - pad * 2, 5);
      snakeCtx.fill();
    });
    var head = snakeBody[0];
    snakeCtx.fillStyle = '#0b0f22';
    snakeCtx.beginPath();
    snakeCtx.arc(head.x * SNAKE_PX + 10 + snakeDir.x * 4, head.y * SNAKE_PX + 10 + snakeDir.y * 4, 2.5, 0, Math.PI * 2);
    snakeCtx.fill();
    snakeParticles.update();
    snakeParticles.draw(snakeCtx);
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

  document.querySelectorAll('[data-dir]').forEach(function (button) {
    button.addEventListener('click', function () {
      var dir = button.dataset.dir;
      if (dir === 'up') snakeSetDir(0, -1);
      else if (dir === 'down') snakeSetDir(0, 1);
      else if (dir === 'left') snakeSetDir(-1, 0);
      else if (dir === 'right') snakeSetDir(1, 0);
    });
  });

  document.getElementById('snake-restart').addEventListener('click', snakeInit);

  // ---------- Breakout ----------
  var BRICK_ROWS = 5, BRICK_COLS = 8;
  var BRICK_COLORS = ['#8b5cf6', '#6366f1', '#22d3ee', '#f472b6', '#fbbf24'];
  var breakoutCanvas = document.getElementById('breakout-canvas');
  var breakoutCtx = breakoutCanvas.getContext('2d');
  var breakoutStatus = document.getElementById('breakout-status');
  var breakout = null;
  var breakoutKeys = { left: false, right: false };
  var breakoutParticles = makeParticles();

  function breakoutInit() {
    var paddleW = 84;
    var brickW = (breakoutCanvas.width - 20) / BRICK_COLS;
    var bricks = [];
    for (var row = 0; row < BRICK_ROWS; row++) {
      for (var col = 0; col < BRICK_COLS; col++) {
        bricks.push({ x: 10 + col * brickW, y: 40 + row * 22, w: brickW - 4, h: 18, color: BRICK_COLORS[row], alive: true });
      }
    }
    breakout = {
      paddleX: breakoutCanvas.width / 2 - paddleW / 2, paddleW: paddleW,
      ball: { x: breakoutCanvas.width / 2, y: breakoutCanvas.height - 40, vx: 3, vy: -3 },
      trail: [], bricks: bricks, score: 0, lives: 3, over: false, won: false
    };
    breakoutStatus.textContent = 'Lives 3 · Score 0';
  }

  function breakoutResetBall() {
    breakout.ball = { x: breakoutCanvas.width / 2, y: breakoutCanvas.height - 40, vx: 3, vy: -3 };
    breakout.trail = [];
  }

  function breakoutUpdateStatus() {
    breakoutStatus.textContent = 'Lives ' + breakout.lives + ' · Score ' + breakout.score;
  }

  function breakoutLoop() {
    if (breakout && !breakout.over && !breakout.won) {
      var ball = breakout.ball;
      if (breakoutKeys.left) breakout.paddleX -= 6;
      if (breakoutKeys.right) breakout.paddleX += 6;
      breakout.paddleX = Math.max(0, Math.min(breakoutCanvas.width - breakout.paddleW, breakout.paddleX));
      ball.x += ball.vx; ball.y += ball.vy;
      breakout.trail.push({ x: ball.x, y: ball.y });
      if (breakout.trail.length > 8) breakout.trail.shift();
      if (ball.x < 8 || ball.x > breakoutCanvas.width - 8) ball.vx = -ball.vx;
      if (ball.y < 8) ball.vy = -ball.vy;
      var paddleY = breakoutCanvas.height - 20;
      if (ball.vy > 0 && ball.y >= paddleY - 8 && ball.y <= paddleY + 8 &&
          ball.x >= breakout.paddleX && ball.x <= breakout.paddleX + breakout.paddleW) {
        ball.vy = -ball.vy;
        beep(440, 0.05, 'triangle');
        var hit = (ball.x - (breakout.paddleX + breakout.paddleW / 2)) / (breakout.paddleW / 2);
        ball.vx = hit * 4.5;
      }
      breakout.bricks.forEach(function (brick) {
        if (!brick.alive) return;
        if (ball.x + 6 > brick.x && ball.x - 6 < brick.x + brick.w &&
            ball.y + 6 > brick.y && ball.y - 6 < brick.y + brick.h) {
          brick.alive = false;
          ball.vy = -ball.vy;
          breakout.score += 10;
          beep(600 + Math.random() * 200, 0.06, 'square');
          breakoutParticles.burst(brick.x + brick.w / 2, brick.y + brick.h / 2, brick.color, 12);
          breakoutUpdateStatus();
        }
      });
      if (ball.y > breakoutCanvas.height + 10) {
        breakout.lives--;
        beep(200, 0.2, 'sawtooth');
        breakoutUpdateStatus();
        if (breakout.lives <= 0) {
          breakout.over = true;
          breakoutStatus.textContent = 'Game over · Score ' + breakout.score;
          recordScore('breakout', breakout.score);
        } else {
          breakoutResetBall();
        }
      }
      if (breakout.bricks.every(function (brick) { return !brick.alive; })) {
        breakout.won = true;
        breakoutStatus.textContent = 'You win! Score ' + breakout.score;
        beep(880, 0.25, 'sine');
        recordScore('breakout', breakout.score);
      }
    }
    breakoutDraw();
    requestAnimationFrame(breakoutLoop);
  }

  function breakoutDraw() {
    breakoutCtx.fillStyle = '#0b0f22';
    breakoutCtx.fillRect(0, 0, breakoutCanvas.width, breakoutCanvas.height);
    if (!breakout) return;
    breakout.bricks.forEach(function (brick) {
      if (!brick.alive) return;
      breakoutCtx.fillStyle = brick.color;
      breakoutCtx.beginPath();
      breakoutCtx.roundRect(brick.x, brick.y, brick.w, brick.h, 5);
      breakoutCtx.fill();
    });
    breakout.trail.forEach(function (point, index) {
      breakoutCtx.globalAlpha = (index + 1) / breakout.trail.length * 0.4;
      breakoutCtx.fillStyle = '#22d3ee';
      breakoutCtx.beginPath();
      breakoutCtx.arc(point.x, point.y, 4, 0, Math.PI * 2);
      breakoutCtx.fill();
      breakoutCtx.globalAlpha = 1;
    });
    var paddleGrad = breakoutCtx.createLinearGradient(breakout.paddleX, 0, breakout.paddleX + breakout.paddleW, 0);
    paddleGrad.addColorStop(0, '#8b5cf6');
    paddleGrad.addColorStop(1, '#22d3ee');
    breakoutCtx.fillStyle = paddleGrad;
    breakoutCtx.beginPath();
    breakoutCtx.roundRect(breakout.paddleX, breakoutCanvas.height - 20, breakout.paddleW, 10, 5);
    breakoutCtx.fill();
    breakoutCtx.fillStyle = '#f7f7ff';
    breakoutCtx.beginPath();
    breakoutCtx.arc(breakout.ball.x, breakout.ball.y, 6, 0, Math.PI * 2);
    breakoutCtx.fill();
    breakoutParticles.update();
    breakoutParticles.draw(breakoutCtx);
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
    if (activeGame !== 'breakout') return;
    if (event.key === 'ArrowLeft') breakoutKeys.left = true;
    else if (event.key === 'ArrowRight') breakoutKeys.right = true;
  });
  document.addEventListener('keyup', function (event) {
    if (event.key === 'ArrowLeft') breakoutKeys.left = false;
    else if (event.key === 'ArrowRight') breakoutKeys.right = false;
  });

  document.getElementById('breakout-restart').addEventListener('click', breakoutInit);

  // ---------- 2048 ----------
  var grid2048 = document.getElementById('grid-2048');
  var status2048 = document.getElementById('status-2048');
  var board2048 = [], score2048 = 0, over2048 = false;

  function tile2048Color(value) {
    var colors = { 2: '#2a3152', 4: '#39406b', 8: '#6366f1', 16: '#8b5cf6', 32: '#f472b6', 64: '#fbbf24', 128: '#22d3ee', 256: '#0ea5e9', 512: '#34d399', 1024: '#f97316', 2048: '#ef4444' };
    return colors[value] || '#ef4444';
  }

  function grid2048Init() {
    board2048 = [];
    for (var i = 0; i < 4; i++) board2048.push([0, 0, 0, 0]);
    score2048 = 0; over2048 = false;
    status2048.textContent = 'Score 0';
    grid2048.innerHTML = '';
    for (var j = 0; j < 16; j++) {
      var tile = document.createElement('div');
      tile.className = 'tile-2048';
      grid2048.appendChild(tile);
    }
    grid2048Spawn(); grid2048Spawn();
    grid2048Render();
  }

  function grid2048Spawn() {
    var empty = [];
    board2048.forEach(function (row, r) { row.forEach(function (value, c) { if (!value) empty.push([r, c]); }); });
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
        tile.style.background = value ? tile2048Color(value) : '#1c2240';
        tile.classList.remove('pop');
      }
    }
  }

  function grid2048Pop(indices) {
    indices.forEach(function (index) {
      var tile = grid2048.children[index];
      if (tile) { tile.classList.add('pop'); setTimeout(function () { tile.classList.remove('pop'); }, 130); }
    });
  }

  function grid2048Slide(row) {
    var filtered = row.filter(function (value) { return value; });
    var result = [], gained = 0, i = 0;
    while (i < filtered.length) {
      if (i + 1 < filtered.length && filtered[i] === filtered[i + 1]) {
        result.push(filtered[i] * 2); gained += filtered[i] * 2; i += 2;
      } else { result.push(filtered[i]); i += 1; }
    }
    while (result.length < 4) result.push(0);
    return { row: result, gained: gained };
  }

  function grid2048Move(direction) {
    if (over2048) return;
    var before = JSON.stringify(board2048);
    var gained = 0, merged = [];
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
    if (gained > 0) { beep(500 + Math.min(gained, 400), 0.08, 'triangle'); merged = board2048.map(function (_, i) { return i; }); }
    status2048.textContent = 'Score ' + score2048;
    grid2048Spawn();
    grid2048Render();
    grid2048Pop(merged);
    if (!grid2048CanMove()) {
      over2048 = true;
      beep(180, 0.3, 'sawtooth');
      status2048.textContent = 'Game over · Score ' + score2048;
      recordScore('2048', score2048);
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

  // ---------- Flappy Bird ----------
  var flappyCanvas = document.getElementById('flappy-canvas');
  var flappyCtx = flappyCanvas.getContext('2d');
  var flappyStatus = document.getElementById('flappy-status');
  var flappy = null;
  var FLAPPY_BIRD_X = 80, FLAPPY_GRAVITY = 0.35, FLAPPY_FLAP = -6.5;
  var FLAPPY_PIPE_SPEED = 2.2, FLAPPY_PIPE_GAP = 95, FLAPPY_PIPE_WIDTH = 46, FLAPPY_SPAWN_FRAMES = 90;
  var flappyParticles = makeParticles();
  var flappyClouds = [];
  for (var ci = 0; ci < 5; ci++) {
    flappyClouds.push({ x: Math.random() * 320, y: 20 + Math.random() * 120, speed: 0.3 + Math.random() * 0.4, size: 14 + Math.random() * 18 });
  }

  function flappyInit() {
    flappy = { state: 'ready', birdY: 160, velocity: 0, pipes: [], frame: 0, score: 0, wing: 0 };
    flappyStatus.textContent = 'Tap to start';
  }

  function flappyFlap() {
    if (flappy.state === 'ready') { flappy.state = 'play'; flappyStatus.textContent = 'Score 0'; }
    if (flappy.state === 'play') {
      flappy.velocity = FLAPPY_FLAP;
      flappy.wing = 1;
      beep(700, 0.06, 'triangle');
      flappyParticles.burst(FLAPPY_BIRD_X - 10, flappy.birdY + 8, '#fbbf24', 5);
    }
    if (flappy.state === 'over') flappyInit();
  }

  function flappyLoop() {
    if (flappy) {
      if (flappy.state === 'play') {
        flappy.frame++;
        flappy.velocity += FLAPPY_GRAVITY;
        flappy.birdY += flappy.velocity;
        flappy.wing = Math.max(0, flappy.wing - 0.08);
        if (flappy.frame % FLAPPY_SPAWN_FRAMES === 0) {
          var gapTop = 40 + Math.random() * (flappyCanvas.height - FLAPPY_PIPE_GAP - 80);
          flappy.pipes.push({ x: flappyCanvas.width, gapTop: gapTop, scored: false });
        }
        flappy.pipes.forEach(function (pipe) { pipe.x -= FLAPPY_PIPE_SPEED; });
        flappy.pipes = flappy.pipes.filter(function (pipe) { return pipe.x + FLAPPY_PIPE_WIDTH > 0; });
        flappy.pipes.forEach(function (pipe) {
          if (!pipe.scored && pipe.x + FLAPPY_PIPE_WIDTH < FLAPPY_BIRD_X - 12) {
            pipe.scored = true; flappy.score++;
            beep(820, 0.08, 'sine');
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
          beep(180, 0.25, 'sawtooth');
          flappyStatus.textContent = 'Game over · Score ' + flappy.score;
          recordScore('flappy', flappy.score);
        }
      }
      flappyClouds.forEach(function (cloud) {
        cloud.x -= cloud.speed;
        if (cloud.x < -40) { cloud.x = flappyCanvas.width + 40; cloud.y = 20 + Math.random() * 120; }
      });
      flappyParticles.update();
    }
    flappyDraw();
    requestAnimationFrame(flappyLoop);
  }

  function flappyDraw() {
    var sky = flappyCtx.createLinearGradient(0, 0, 0, flappyCanvas.height);
    sky.addColorStop(0, '#101532');
    sky.addColorStop(1, '#1a1040');
    flappyCtx.fillStyle = sky;
    flappyCtx.fillRect(0, 0, flappyCanvas.width, flappyCanvas.height);
    flappyClouds.forEach(function (cloud) {
      flappyCtx.fillStyle = '#ffffff10';
      flappyCtx.beginPath();
      flappyCtx.arc(cloud.x, cloud.y, cloud.size, 0, Math.PI * 2);
      flappyCtx.arc(cloud.x + cloud.size, cloud.y + 4, cloud.size * 0.7, 0, Math.PI * 2);
      flappyCtx.fill();
    });
    if (flappy) {
      flappy.pipes.forEach(function (pipe) {
        var grad = flappyCtx.createLinearGradient(pipe.x, 0, pipe.x + FLAPPY_PIPE_WIDTH, 0);
        grad.addColorStop(0, '#34d399');
        grad.addColorStop(1, '#0ea5e9');
        flappyCtx.fillStyle = grad;
        flappyCtx.fillRect(pipe.x, 0, FLAPPY_PIPE_WIDTH, pipe.gapTop);
        flappyCtx.fillRect(pipe.x, pipe.gapTop + FLAPPY_PIPE_GAP, FLAPPY_PIPE_WIDTH, flappyCanvas.height - pipe.gapTop - FLAPPY_PIPE_GAP);
        flappyCtx.fillStyle = '#ffffff22';
        flappyCtx.fillRect(pipe.x, pipe.gapTop - 8, FLAPPY_PIPE_WIDTH, 8);
        flappyCtx.fillRect(pipe.x, pipe.gapTop + FLAPPY_PIPE_GAP, FLAPPY_PIPE_WIDTH, 8);
      });
      var bob = flappy.state === 'ready' ? Math.sin(Date.now() / 200) * 6 : 0;
      var by = flappy.birdY + bob;
      flappyCtx.save();
      flappyCtx.translate(FLAPPY_BIRD_X, by);
      flappyCtx.rotate(Math.min(0.5, Math.max(-0.5, flappy.velocity * 0.06)));
      flappyCtx.fillStyle = '#fbbf24';
      flappyCtx.beginPath();
      flappyCtx.arc(0, 0, 13, 0, Math.PI * 2);
      flappyCtx.fill();
      flappyCtx.fillStyle = '#f59e0b';
      flappyCtx.beginPath();
      flappyCtx.ellipse(-3, 2 + flappy.wing * 4, 8, 5 + flappy.wing * 3, -0.4, 0, Math.PI * 2);
      flappyCtx.fill();
      flappyCtx.fillStyle = '#0b0f22';
      flappyCtx.beginPath(); flappyCtx.arc(6, -4, 3, 0, Math.PI * 2); flappyCtx.fill();
      flappyCtx.fillStyle = '#f472b6';
      flappyCtx.beginPath();
      flappyCtx.moveTo(11, 0); flappyCtx.lineTo(20, 3); flappyCtx.lineTo(11, 6);
      flappyCtx.closePath(); flappyCtx.fill();
      flappyCtx.restore();
      flappyParticles.update();
      flappyParticles.draw(flappyCtx);
    }
  }

  flappyCanvas.addEventListener('click', flappyFlap);
  flappyCanvas.addEventListener('touchstart', function (event) { event.preventDefault(); flappyFlap(); }, { passive: false });
  document.addEventListener('keydown', function (event) {
    if (activeGame !== 'flappy') return;
    if (event.key === ' ' || event.code === 'Space') { flappyFlap(); event.preventDefault(); }
  });
  document.getElementById('flappy-restart').addEventListener('click', flappyInit);

  // ---------- Tetris ----------
  var TET_COLS = 10, TET_ROWS = 20, TET_CELL = 16;
  var TET_OFFSET_X = 30;
  var tetrisCanvas = document.getElementById('tetris-canvas');
  var tetrisCtx = tetrisCanvas.getContext('2d');
  var tetrisStatus = document.getElementById('tetris-status');
  var tetris = null, tetrisDropTimer = 0, tetrisLastTime = 0;
  var tetrisParticles = makeParticles();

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
    tetris = { board: board, score: 0, lines: 0, level: 1, over: false, piece: null, next: null };
    tetris.next = TET_PIECES[Math.floor(Math.random() * TET_PIECES.length)];
    tetrisSpawn();
    tetrisStatus.textContent = 'Score 0 · Level 1';
    tetrisLastTime = 0;
  }

  function tetrisSpawn() {
    var template = tetris.next || TET_PIECES[Math.floor(Math.random() * TET_PIECES.length)];
    tetris.next = TET_PIECES[Math.floor(Math.random() * TET_PIECES.length)];
    tetris.piece = { cells: template.cells, color: template.color, x: 3, y: 0 };
    if (tetrisCollides(tetris.piece.cells, tetris.piece.x, tetris.piece.y)) {
      tetris.over = true;
      tetrisStatus.textContent = 'Game over · Score ' + tetris.score;
      beep(160, 0.3, 'sawtooth');
      recordScore('tetris', tetris.score);
    }
  }

  function tetrisCollides(cells, x, y) {
    return cells.some(function (cell) {
      var gx = x + cell[0], gy = y + cell[1];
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
        beep(560, 0.05, 'triangle');
        return;
      }
    }
  }

  function tetrisMove(dx) {
    if (!tetris || tetris.over) return;
    if (!tetrisCollides(tetris.piece.cells, tetris.piece.x + dx, tetris.piece.y)) tetris.piece.x += dx;
  }

  function tetrisGhostY() {
    var y = tetris.piece.y;
    while (!tetrisCollides(tetris.piece.cells, tetris.piece.x, y + 1)) y++;
    return y;
  }

  function tetrisLock() {
    tetris.piece.cells.forEach(function (cell) {
      var gx = tetris.piece.x + cell[0], gy = tetris.piece.y + cell[1];
      if (gy >= 0 && gy < TET_ROWS && gx >= 0 && gx < TET_COLS) tetris.board[gy][gx] = tetris.piece.color;
    });
    var before = tetris.board.length;
    var clearedRows = [];
    tetris.board.forEach(function (row, index) {
      if (row.every(function (value) { return value; })) clearedRows.push(index);
    });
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
      beep(760 + cleared * 60, 0.12, 'sine');
      clearedRows.forEach(function (rowIndex) {
        tetrisParticles.burst(TET_OFFSET_X + TET_COLS * TET_CELL / 2, rowIndex * TET_CELL + 8, '#22d3ee', 14);
      });
    }
    tetrisSpawn();
  }

  function tetrisDropInterval() { return Math.max(120, 500 - (tetris.level - 1) * 40); }

  function tetrisLoop(time) {
    if (tetris && !tetris.over) {
      if (!tetrisLastTime) tetrisLastTime = time;
      tetrisDropTimer += time - tetrisLastTime;
      tetrisLastTime = time;
      if (tetrisDropTimer > tetrisDropInterval()) {
        tetrisDropTimer = 0;
        if (!tetrisCollides(tetris.piece.cells, tetris.piece.x, tetris.piece.y + 1)) tetris.piece.y++;
        else tetrisLock();
      }
      tetrisParticles.update();
    }
    tetrisDraw();
    requestAnimationFrame(tetrisLoop);
  }

  function tetrisDraw() {
    tetrisCtx.fillStyle = '#0b0f22';
    tetrisCtx.fillRect(0, 0, tetrisCanvas.width, tetrisCanvas.height);
    if (!tetris) return;
    tetrisCtx.strokeStyle = '#ffffff14';
    tetrisCtx.strokeRect(TET_OFFSET_X - 1, -1, TET_COLS * TET_CELL + 2, TET_ROWS * TET_CELL + 2);
    tetris.board.forEach(function (row, r) {
      row.forEach(function (value, c) {
        if (!value) return;
        tetrisCtx.fillStyle = value;
        tetrisCtx.beginPath();
        tetrisCtx.roundRect(TET_OFFSET_X + c * TET_CELL + 1, r * TET_CELL + 1, TET_CELL - 2, TET_CELL - 2, 3);
        tetrisCtx.fill();
      });
    });
    if (tetris.piece && !tetris.over) {
      var ghostY = tetrisGhostY();
      tetrisCtx.globalAlpha = 0.22;
      tetrisCtx.fillStyle = tetris.piece.color;
      tetris.piece.cells.forEach(function (cell) {
        var gx = tetris.piece.x + cell[0], gy = ghostY + cell[1];
        if (gy < 0) return;
        tetrisCtx.beginPath();
        tetrisCtx.roundRect(TET_OFFSET_X + gx * TET_CELL + 1, gy * TET_CELL + 1, TET_CELL - 2, TET_CELL - 2, 3);
        tetrisCtx.fill();
      });
      tetrisCtx.globalAlpha = 1;
      tetrisCtx.fillStyle = tetris.piece.color;
      tetris.piece.cells.forEach(function (cell) {
        var gx = tetris.piece.x + cell[0], gy = tetris.piece.y + cell[1];
        if (gy < 0) return;
        tetrisCtx.beginPath();
        tetrisCtx.roundRect(TET_OFFSET_X + gx * TET_CELL + 1, gy * TET_CELL + 1, TET_CELL - 2, TET_CELL - 2, 3);
        tetrisCtx.fill();
      });
    }
    tetrisCtx.fillStyle = '#a8aecb';
    tetrisCtx.font = '700 11px Inter, sans-serif';
    tetrisCtx.fillText('NEXT', 210, 24);
    if (tetris.next) {
      tetrisCtx.fillStyle = tetris.next.color;
      tetris.next.cells.forEach(function (cell) {
        tetrisCtx.beginPath();
        tetrisCtx.roundRect(210 + cell[0] * 14 + 1, 34 + cell[1] * 14 + 1, 12, 12, 3);
        tetrisCtx.fill();
      });
    }
    tetrisParticles.update();
    tetrisParticles.draw(tetrisCtx);
  }

  document.addEventListener('keydown', function (event) {
    if (activeGame !== 'tetris' || !tetris || tetris.over) return;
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

  // ---------- bootstrap ----------
  renderProfileBar();
  renderLeaderboard();
  if (isMember()) {
    memoryInit();
    snakeInit();
    (function snakeLoop() { snakeDraw(); requestAnimationFrame(snakeLoop); })();
    breakoutInit();
    breakoutLoop();
    grid2048Init();
    flappyInit();
    flappyLoop();
    tetrisInit();
    tetrisLoop(0);
  } else {
    applyLocks();
  }
})();

