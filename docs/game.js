(() => {
  const GRID = 18;
  const canvas = document.getElementById('board');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best');
  const overlay = document.getElementById('overlay');
  const overlayMsg = document.getElementById('overlayMsg');
  const startBtn = document.getElementById('startBtn');

  const BEST_KEY = 'slither-snake-best';
  let best = parseInt(localStorage.getItem(BEST_KEY) || '0', 10);
  bestEl.textContent = best;

  let cell = 0;
  let snake, dir, nextDir, food, score, running, tickMs, acc, lastTs;

  function resize() {
    const size = Math.min(canvas.parentElement.clientWidth - 24, canvas.parentElement.clientHeight - 24);
    const px = Math.floor(size / GRID) * GRID;
    canvas.width = px * devicePixelRatio;
    canvas.height = px * devicePixelRatio;
    canvas.style.width = px + 'px';
    canvas.style.height = px + 'px';
    cell = canvas.width / GRID;
    draw();
  }

  function reset() {
    const mid = Math.floor(GRID / 2);
    snake = [{ x: mid - 1, y: mid }, { x: mid - 2, y: mid }, { x: mid - 3, y: mid }];
    dir = { x: 1, y: 0 };
    nextDir = dir;
    score = 0;
    tickMs = 140;
    acc = 0;
    lastTs = 0;
    scoreEl.textContent = '0';
    placeFood();
  }

  function placeFood() {
    let pos;
    do {
      pos = { x: Math.floor(Math.random() * GRID), y: Math.floor(Math.random() * GRID) };
    } while (snake.some(s => s.x === pos.x && s.y === pos.y));
    food = pos;
  }

  function setDir(nx, ny) {
    if (nx === -dir.x && ny === -dir.y) return; // no reversing
    nextDir = { x: nx, y: ny };
  }

  const DIRS = {
    up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0]
  };

  document.querySelectorAll('.d').forEach(btn => {
    btn.addEventListener('pointerdown', e => {
      e.preventDefault();
      const [x, y] = DIRS[btn.dataset.dir];
      setDir(x, y);
    });
  });

  window.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp' || e.key === 'w') setDir(0, -1);
    else if (e.key === 'ArrowDown' || e.key === 's') setDir(0, 1);
    else if (e.key === 'ArrowLeft' || e.key === 'a') setDir(-1, 0);
    else if (e.key === 'ArrowRight' || e.key === 'd') setDir(1, 0);
  });

  let touchStart = null;
  canvas.addEventListener('touchstart', e => {
    const t = e.changedTouches[0];
    touchStart = { x: t.clientX, y: t.clientY };
  }, { passive: true });

  canvas.addEventListener('touchend', e => {
    if (!touchStart) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.x;
    const dy = t.clientY - touchStart.y;
    if (Math.abs(dx) < 20 && Math.abs(dy) < 20) { touchStart = null; return; }
    if (Math.abs(dx) > Math.abs(dy)) setDir(dx > 0 ? 1 : -1, 0);
    else setDir(0, dy > 0 ? 1 : -1);
    touchStart = null;
  }, { passive: true });

  function step() {
    dir = nextDir;
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

    if (head.x < 0 || head.y < 0 || head.x >= GRID || head.y >= GRID || snake.some(s => s.x === head.x && s.y === head.y)) {
      gameOver();
      return;
    }

    snake.unshift(head);

    if (head.x === food.x && head.y === food.y) {
      score++;
      scoreEl.textContent = score;
      tickMs = Math.max(70, tickMs - 3);
      if (navigator.vibrate) navigator.vibrate(15);
      placeFood();
    } else {
      snake.pop();
    }
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // subtle grid
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        if ((x + y) % 2 === 0) ctx.fillRect(x * cell, y * cell, cell, cell);
      }
    }

    if (food) {
      ctx.fillStyle = '#ef5350';
      roundRect(food.x * cell + cell * 0.15, food.y * cell + cell * 0.15, cell * 0.7, cell * 0.7, cell * 0.25);
      ctx.fill();
    }

    if (snake) {
      snake.forEach((s, i) => {
        ctx.fillStyle = i === 0 ? '#39d674' : '#22aa58';
        const pad = i === 0 ? 0.06 : 0.1;
        roundRect(s.x * cell + cell * pad, s.y * cell + cell * pad, cell * (1 - pad * 2), cell * (1 - pad * 2), cell * 0.28);
        ctx.fill();
      });
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function gameOver() {
    running = false;
    if (score > best) {
      best = score;
      localStorage.setItem(BEST_KEY, String(best));
      bestEl.textContent = best;
    }
    overlayMsg.innerHTML = `Game over — you scored <strong>${score}</strong>.<br>Swipe or use the arrows to move.`;
    startBtn.textContent = 'Play Again';
    overlay.classList.remove('hidden');
  }

  function loop(ts) {
    if (!running) return;
    if (!lastTs) lastTs = ts;
    acc += ts - lastTs;
    lastTs = ts;
    while (acc >= tickMs) {
      step();
      acc -= tickMs;
      if (!running) { draw(); return; }
    }
    draw();
    requestAnimationFrame(loop);
  }

  function start() {
    reset();
    overlay.classList.add('hidden');
    running = true;
    lastTs = 0;
    requestAnimationFrame(loop);
  }

  startBtn.addEventListener('click', start);
  window.addEventListener('resize', resize);
  resize();
  draw();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }
})();
