const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;

const GRAVITY = 0.7;
const MOVE_ACCEL = 0.6;
const MAX_SPEED = 5;
const FRICTION = 0.82;
const JUMP_FORCE = -13;
const LEVEL_WIDTH = 3400;
const GROUND_Y = 400;

const keys = {};
window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (e.code === "Space" || e.code === "ArrowUp") e.preventDefault();
});
window.addEventListener("keyup", (e) => (keys[e.code] = false));

function makePlatforms() {
  return [
    { x: 0, y: GROUND_Y, w: 550, h: 50 },
    { x: 650, y: GROUND_Y, w: 350, h: 50 },
    { x: 1100, y: GROUND_Y, w: 250, h: 50 },
    { x: 1450, y: GROUND_Y, w: 1950, h: 50 },

    { x: 250, y: 300, w: 100, h: 20 },
    { x: 450, y: 250, w: 100, h: 20 },
    { x: 720, y: 320, w: 120, h: 20 },
    { x: 900, y: 260, w: 100, h: 20 },
    { x: 1150, y: 300, w: 120, h: 20 },
    { x: 1600, y: 330, w: 120, h: 20 },
    { x: 1800, y: 270, w: 100, h: 20 },
    { x: 2000, y: 330, w: 150, h: 20 },
    { x: 2300, y: 280, w: 120, h: 20 },
    { x: 2550, y: 330, w: 120, h: 20 },
    { x: 2800, y: 260, w: 150, h: 20 },
  ];
}

function makeCoins() {
  const spots = [
    [280, 270], [480, 220], [750, 290], [930, 230], [1180, 270],
    [1630, 300], [1830, 240], [2030, 300], [2330, 250], [2580, 300],
    [2830, 230], [2900, 230], [2970, 230],
  ];
  return spots.map(([x, y]) => ({ x, y, r: 8, collected: false }));
}

function makeEnemies() {
  return [
    { x: 700, y: GROUND_Y - 28, w: 28, h: 28, dir: 1, min: 650, max: 970, alive: true },
    { x: 1500, y: GROUND_Y - 28, w: 28, h: 28, dir: 1, min: 1450, max: 1750, alive: true },
    { x: 2050, y: GROUND_Y - 28, w: 28, h: 28, dir: -1, min: 2000, max: 2300, alive: true },
    { x: 2900, y: GROUND_Y - 28, w: 28, h: 28, dir: 1, min: 2850, max: 3150, alive: true },
  ];
}

let platforms, coins, enemies, goal, player, camera, state;

function resetGame() {
  platforms = makePlatforms();
  coins = makeCoins();
  enemies = makeEnemies();
  goal = { x: LEVEL_WIDTH - 150, y: GROUND_Y - 180, w: 10, h: 180 };
  player = {
    x: 50, y: 300, w: 28, h: 40,
    vx: 0, vy: 0,
    onGround: false,
    facing: 1,
    score: 0,
    lives: 3,
  };
  camera = { x: 0 };
  state = "playing"; // playing | dead | win
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function respawnPlayer() {
  player.x = 50;
  player.y = 300;
  player.vx = 0;
  player.vy = 0;
  camera.x = 0;
}

function killPlayer() {
  player.lives -= 1;
  if (player.lives <= 0) {
    state = "dead";
  } else {
    respawnPlayer();
  }
}

function update() {
  if (state !== "playing") {
    if (keys["KeyR"]) resetGame();
    return;
  }

  // horizontal input
  if (keys["ArrowLeft"] || keys["KeyA"]) {
    player.vx -= MOVE_ACCEL;
    player.facing = -1;
  } else if (keys["ArrowRight"] || keys["KeyD"]) {
    player.vx += MOVE_ACCEL;
    player.facing = 1;
  } else {
    player.vx *= FRICTION;
    if (Math.abs(player.vx) < 0.05) player.vx = 0;
  }
  player.vx = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, player.vx));

  if ((keys["Space"] || keys["ArrowUp"] || keys["KeyW"]) && player.onGround) {
    player.vy = JUMP_FORCE;
    player.onGround = false;
  }

  player.vy += GRAVITY;
  if (player.vy > 18) player.vy = 18;

  // move horizontally then resolve
  player.x += player.vx;
  for (const p of platforms) {
    if (rectsOverlap(player, p)) {
      if (player.vx > 0) player.x = p.x - player.w;
      else if (player.vx < 0) player.x = p.x + p.w;
      player.vx = 0;
    }
  }
  player.x = Math.max(0, Math.min(LEVEL_WIDTH - player.w, player.x));

  // move vertically then resolve
  player.onGround = false;
  player.y += player.vy;
  for (const p of platforms) {
    if (rectsOverlap(player, p)) {
      if (player.vy > 0) {
        player.y = p.y - player.h;
        player.vy = 0;
        player.onGround = true;
      } else if (player.vy < 0) {
        player.y = p.y + p.h;
        player.vy = 0;
      }
    }
  }

  // fell into a pit
  if (player.y > H + 100) {
    killPlayer();
  }

  // enemies
  for (const e of enemies) {
    if (!e.alive) continue;
    e.x += e.dir * 1.6;
    if (e.x < e.min || e.x + e.w > e.max) e.dir *= -1;

    if (rectsOverlap(player, e)) {
      const stomping = player.vy > 0 && player.y + player.h - e.y < 16;
      if (stomping) {
        e.alive = false;
        player.vy = JUMP_FORCE * 0.6;
        player.score += 100;
      } else {
        killPlayer();
      }
    }
  }

  // coins
  for (const c of coins) {
    if (c.collected) continue;
    const dx = player.x + player.w / 2 - c.x;
    const dy = player.y + player.h / 2 - c.y;
    if (Math.sqrt(dx * dx + dy * dy) < c.r + 16) {
      c.collected = true;
      player.score += 10;
    }
  }

  // goal
  if (rectsOverlap(player, goal)) {
    state = "win";
  }

  // camera follows player, clamped to level bounds
  camera.x = player.x - W / 2;
  camera.x = Math.max(0, Math.min(LEVEL_WIDTH - W, camera.x));
}

function drawBackground() {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#5c94fc");
  grad.addColorStop(1, "#a8d4ff");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // parallax hills
  ctx.fillStyle = "#3fae4a";
  const hillOffset = -camera.x * 0.3;
  for (let i = 0; i < 8; i++) {
    const hx = (i * 300 + hillOffset) % (W + 400) - 200;
    ctx.beginPath();
    ctx.arc(hx, GROUND_Y + 40, 90, Math.PI, 0);
    ctx.fill();
  }
}

function draw() {
  drawBackground();

  ctx.save();
  ctx.translate(-camera.x, 0);

  // platforms
  for (const p of platforms) {
    ctx.fillStyle = p.y === GROUND_Y ? "#8b5a2b" : "#c97b3d";
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = "#4caf50";
    ctx.fillRect(p.x, p.y, p.w, 8);
  }

  // coins
  for (const c of coins) {
    if (c.collected) continue;
    ctx.fillStyle = "#ffd700";
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#b8860b";
    ctx.stroke();
  }

  // enemies
  for (const e of enemies) {
    if (!e.alive) continue;
    ctx.fillStyle = "#c0392b";
    ctx.fillRect(e.x, e.y, e.w, e.h);
    ctx.fillStyle = "#fff";
    ctx.fillRect(e.x + 5, e.y + 6, 5, 5);
    ctx.fillRect(e.x + e.w - 10, e.y + 6, 5, 5);
  }

  // goal flagpole
  ctx.fillStyle = "#888";
  ctx.fillRect(goal.x, goal.y, goal.w, goal.h);
  ctx.fillStyle = "#e74c3c";
  ctx.beginPath();
  ctx.moveTo(goal.x + goal.w, goal.y + 10);
  ctx.lineTo(goal.x + goal.w + 30, goal.y + 22);
  ctx.lineTo(goal.x + goal.w, goal.y + 34);
  ctx.fill();

  // player
  ctx.fillStyle = "#2255cc";
  ctx.fillRect(player.x, player.y, player.w, player.h);
  ctx.fillStyle = "#ffd9a0";
  ctx.fillRect(player.x + (player.facing > 0 ? player.w - 10 : 2), player.y + 4, 8, 8);

  ctx.restore();

  // UI
  ctx.fillStyle = "#fff";
  ctx.font = "bold 18px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`SCORE: ${player.score}`, 16, 28);
  ctx.fillText(`LIVES: ${player.lives}`, 16, 52);

  if (state === "dead") {
    overlayText("GAME OVER", "R キーでリスタート");
  } else if (state === "win") {
    overlayText("CLEAR!", `SCORE ${player.score} — R キーでリスタート`);
  }
}

function overlayText(title, subtitle) {
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.font = "bold 48px sans-serif";
  ctx.fillText(title, W / 2, H / 2 - 10);
  ctx.font = "20px sans-serif";
  ctx.fillText(subtitle, W / 2, H / 2 + 30);
  ctx.textAlign = "left";
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

resetGame();
loop();
