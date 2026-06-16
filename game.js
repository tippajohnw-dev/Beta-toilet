const profileKey = "flushRush.profile.v1";
const bestKey = "flushRush.best.v1";

const authView = document.querySelector("#authView");
const gameView = document.querySelector("#gameView");
const setupForm = document.querySelector("#setupForm");
const loginForm = document.querySelector("#loginForm");
const setupName = document.querySelector("#setupName");
const setupPin = document.querySelector("#setupPin");
const avatarFile = document.querySelector("#avatarFile");
const loginPin = document.querySelector("#loginPin");
const authMessage = document.querySelector("#authMessage");
const loginAvatar = document.querySelector("#loginAvatar");
const loginTitle = document.querySelector("#loginTitle");
const resetProfileButton = document.querySelector("#resetProfileButton");
const playerName = document.querySelector("#playerName");
const scoreValue = document.querySelector("#scoreValue");
const bestValue = document.querySelector("#bestValue");
const lifeValue = document.querySelector("#lifeValue");
const powerFill = document.querySelector("#powerFill");
const flushButton = document.querySelector("#flushButton");
const pauseButton = document.querySelector("#pauseButton");
const startButton = document.querySelector("#startButton");
const restartButton = document.querySelector("#restartButton");
const startOverlay = document.querySelector("#startOverlay");
const gameOverOverlay = document.querySelector("#gameOverOverlay");
const finalScore = document.querySelector("#finalScore");
const canvas = document.querySelector("#gameCanvas");
const ctx = canvas.getContext("2d");

let profile = loadProfile();
let playerImage = null;
let pointerActive = false;
let lastFrame = 0;
let animationId = 0;
let renderScale = 1;
let game = createGameState();

function loadProfile() {
  try {
    return JSON.parse(localStorage.getItem(profileKey));
  } catch {
    return null;
  }
}

function saveProfile(nextProfile) {
  localStorage.setItem(profileKey, JSON.stringify(nextProfile));
  profile = nextProfile;
}

function showAuth() {
  authView.classList.remove("hidden");
  gameView.classList.add("hidden");
  authMessage.textContent = "";

  if (!profile) {
    setupForm.classList.remove("hidden");
    loginForm.classList.add("hidden");
    setupPin.focus();
    return;
  }

  setupForm.classList.add("hidden");
  loginForm.classList.remove("hidden");
  loginTitle.textContent = `${profile.name} ใส่ PIN เพื่อเข้าเล่น`;
  loginAvatar.style.backgroundImage = profile.avatar ? `url(${profile.avatar})` : "";
  loginPin.value = "";
  loginPin.focus();
}

async function pinHash(pin) {
  const data = new TextEncoder().encode(`flush-rush:${pin}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      resolve("");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

setupForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const pin = setupPin.value.trim();

  if (!/^\d{4}$/.test(pin)) {
    authMessage.textContent = "ตั้ง PIN เป็นตัวเลข 4 ตัว";
    setupPin.focus();
    return;
  }

  const avatar = await fileToDataUrl(avatarFile.files[0]);
  saveProfile({
    name: setupName.value.trim() || "น้องฮีโร่",
    pinHash: await pinHash(pin),
    avatar,
  });
  await preparePlayerImage();
  enterGame();
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!profile) {
    showAuth();
    return;
  }

  if ((await pinHash(loginPin.value.trim())) !== profile.pinHash) {
    authMessage.textContent = "PIN ไม่ถูกต้อง";
    loginPin.value = "";
    loginPin.focus();
    return;
  }

  await preparePlayerImage();
  enterGame();
});

resetProfileButton.addEventListener("click", () => {
  const ok = window.confirm("ลบชื่อ รูป และ PIN ที่ตั้งไว้ในเครื่องนี้?");
  if (!ok) return;

  localStorage.removeItem(profileKey);
  profile = null;
  showAuth();
});

function enterGame() {
  authView.classList.add("hidden");
  gameView.classList.remove("hidden");
  playerName.textContent = profile?.name || "น้องฮีโร่";
  bestValue.textContent = String(getBestScore());
  resizeCanvas();
  resetGame();
  drawScene(0);
}

function createGameState() {
  return {
    running: false,
    paused: false,
    over: false,
    score: 0,
    lives: 3,
    power: 0,
    speed: 270,
    spawnTimer: 0,
    starTimer: 0,
    time: 0,
    shake: 0,
    player: {
      x: 0,
      y: 0,
      r: 36,
      targetX: 0,
    },
    obstacles: [],
    stars: [],
    splashes: [],
  };
}

function resetGame() {
  game = createGameState();
  const playWidth = canvas.width / devicePixelRatio;
  const playHeight = canvas.height / devicePixelRatio;
  game.player.x = playWidth / 2;
  game.player.targetX = playWidth / 2;
  game.player.y = playHeight - 118;
  startOverlay.classList.remove("hidden");
  gameOverOverlay.classList.add("hidden");
  pauseButton.textContent = "Ⅱ";
  updateHud();
}

function startGame() {
  resetGame();
  game.running = true;
  startOverlay.classList.add("hidden");
  lastFrame = performance.now();
  cancelAnimationFrame(animationId);
  animationId = requestAnimationFrame(tick);
}

function endGame() {
  game.running = false;
  game.over = true;
  const best = Math.max(getBestScore(), Math.floor(game.score));
  localStorage.setItem(bestKey, String(best));
  bestValue.textContent = String(best);
  finalScore.textContent = `ได้ ${Math.floor(game.score)} แต้ม`;
  gameOverOverlay.classList.remove("hidden");
}

function getBestScore() {
  return Number(localStorage.getItem(bestKey) || 0);
}

function updateHud() {
  scoreValue.textContent = String(Math.floor(game.score));
  lifeValue.textContent = String(game.lives);
  bestValue.textContent = String(Math.max(getBestScore(), Math.floor(game.score)));
  const powerPercent = Math.min(100, game.power);
  powerFill.style.width = `${powerPercent}%`;
  flushButton.disabled = powerPercent < 100 || !game.running || game.paused;
}

function tick(now) {
  const dt = Math.min(0.034, (now - lastFrame) / 1000 || 0);
  lastFrame = now;

  if (game.running && !game.paused) {
    updateGame(dt);
  }

  drawScene(dt);

  if (game.running) {
    animationId = requestAnimationFrame(tick);
  }
}

function updateGame(dt) {
  const width = canvas.width / renderScale;
  const height = canvas.height / renderScale;
  game.time += dt;
  game.score += dt * 12;
  game.speed = Math.min(520, 270 + game.time * 9);
  game.spawnTimer -= dt;
  game.starTimer -= dt;
  game.shake = Math.max(0, game.shake - dt * 36);

  game.player.x += (game.player.targetX - game.player.x) * Math.min(1, dt * 12);
  game.player.x = clamp(game.player.x, game.player.r + 12, width - game.player.r - 12);

  if (game.spawnTimer <= 0) {
    spawnObstacle(width);
    game.spawnTimer = random(0.58, 1.02);
  }

  if (game.starTimer <= 0) {
    spawnStar(width);
    game.starTimer = random(0.55, 0.95);
  }

  for (const obstacle of game.obstacles) {
    obstacle.y += obstacle.speed * dt;
    obstacle.spin += obstacle.spinSpeed * dt;
  }

  for (const star of game.stars) {
    star.y += star.speed * dt;
    star.spin += dt * 4;
  }

  for (const splash of game.splashes) {
    splash.age += dt;
    splash.y += splash.vy * dt;
    splash.x += splash.vx * dt;
  }

  game.obstacles = game.obstacles.filter((item) => item.y < height + 120 && !item.dead);
  game.stars = game.stars.filter((item) => item.y < height + 80 && !item.dead);
  game.splashes = game.splashes.filter((item) => item.age < item.life);

  handleCollisions();
  updateHud();
}

function spawnObstacle(width) {
  const lanePadding = 58;
  const size = random(42, 64);
  game.obstacles.push({
    x: random(lanePadding, width - lanePadding),
    y: -size,
    r: size * 0.52,
    size,
    speed: game.speed + random(-20, 64),
    spin: random(-0.2, 0.2),
    spinSpeed: random(-1, 1),
  });
}

function spawnStar(width) {
  game.stars.push({
    x: random(42, width - 42),
    y: -36,
    r: 18,
    speed: game.speed * 0.86,
    spin: random(0, Math.PI),
  });
}

function handleCollisions() {
  const player = game.player;

  for (const star of game.stars) {
    if (distance(player.x, player.y, star.x, star.y) < player.r + star.r) {
      star.dead = true;
      game.score += 50;
      game.power = Math.min(100, game.power + 18);
      burst(star.x, star.y, "#ffd166", 9);
    }
  }

  for (const obstacle of game.obstacles) {
    if (distance(player.x, player.y, obstacle.x, obstacle.y) < player.r + obstacle.r * 0.78) {
      obstacle.dead = true;
      game.lives -= 1;
      game.shake = 8;
      burst(obstacle.x, obstacle.y, "#8ee3ef", 13);

      if (game.lives <= 0) {
        endGame();
      }
    }
  }
}

function triggerFlush() {
  if (game.power < 100 || !game.running || game.paused) return;

  game.power = 0;
  game.score += game.obstacles.length * 35;
  for (const obstacle of game.obstacles) {
    burst(obstacle.x, obstacle.y, "#8ee3ef", 12);
    obstacle.dead = true;
  }
  game.shake = 5;
  updateHud();
}

function burst(x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    const angle = random(0, Math.PI * 2);
    const speed = random(60, 180);
    game.splashes.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      age: 0,
      life: random(0.32, 0.62),
      color,
      size: random(3, 8),
    });
  }
}

function drawScene() {
  const width = canvas.width / renderScale;
  const height = canvas.height / renderScale;
  const shakeX = game.shake ? random(-game.shake, game.shake) : 0;
  const shakeY = game.shake ? random(-game.shake, game.shake) : 0;

  ctx.save();
  ctx.clearRect(0, 0, width, height);
  ctx.translate(shakeX, shakeY);
  drawBackground(width, height);

  for (const star of game.stars) {
    drawStar(star.x, star.y, star.r, star.spin);
  }

  for (const obstacle of game.obstacles) {
    drawToilet(obstacle);
  }

  drawPlayer(game.player.x, game.player.y, game.player.r);

  for (const splash of game.splashes) {
    const alpha = 1 - splash.age / splash.life;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = splash.color;
    ctx.beginPath();
    ctx.arc(splash.x, splash.y, splash.size * alpha, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  if (game.paused && game.running) {
    ctx.fillStyle = "rgba(4, 10, 18, 0.5)";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#f4f7fb";
    ctx.font = "900 34px ui-rounded, system-ui";
    ctx.textAlign = "center";
    ctx.fillText("พักเกม", width / 2, height / 2);
  }

  ctx.restore();
}

function drawBackground(width, height) {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#183653");
  gradient.addColorStop(0.58, "#102033");
  gradient.addColorStop(1, "#0b302e");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 2;
  const roadLeft = width * 0.18;
  const roadRight = width * 0.82;
  ctx.beginPath();
  ctx.moveTo(roadLeft, 0);
  ctx.lineTo(width * 0.05, height);
  ctx.moveTo(roadRight, 0);
  ctx.lineTo(width * 0.95, height);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 209, 102, 0.16)";
  ctx.setLineDash([24, 28]);
  ctx.lineDashOffset = -game.time * 90;
  ctx.beginPath();
  ctx.moveTo(width / 2, -40);
  ctx.lineTo(width / 2, height + 40);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawPlayer(x, y, r) {
  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath();
  ctx.ellipse(0, r * 0.92, r * 0.82, r * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#18c4a3";
  ctx.beginPath();
  ctx.roundRect(-r * 0.72, -r * 0.22, r * 1.44, r * 1.3, 12);
  ctx.fill();

  ctx.fillStyle = "#0f766d";
  ctx.fillRect(-r * 0.48, r * 0.86, r * 0.32, r * 0.5);
  ctx.fillRect(r * 0.16, r * 0.86, r * 0.32, r * 0.5);

  if (playerImage) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, -r * 0.62, r * 0.66, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(playerImage, -r * 0.66, -r * 1.28, r * 1.32, r * 1.32);
    ctx.restore();
  } else {
    ctx.fillStyle = "#ffd7aa";
    ctx.beginPath();
    ctx.arc(0, -r * 0.62, r * 0.66, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#102033";
    ctx.beginPath();
    ctx.arc(-r * 0.22, -r * 0.68, 3.4, 0, Math.PI * 2);
    ctx.arc(r * 0.22, -r * 0.68, 3.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#102033";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -r * 0.5, r * 0.22, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }

  ctx.lineWidth = 4;
  ctx.strokeStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(0, -r * 0.62, r * 0.68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawToilet(obstacle) {
  const { x, y, size, spin } = obstacle;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin * 0.08);
  ctx.fillStyle = "rgba(0,0,0,0.24)";
  ctx.beginPath();
  ctx.ellipse(0, size * 0.54, size * 0.48, size * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#edf7ff";
  ctx.strokeStyle = "#88a7bf";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-size * 0.42, -size * 0.44, size * 0.84, size * 0.38, 7);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(0, size * 0.03, size * 0.48, size * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#b8ecff";
  ctx.beginPath();
  ctx.ellipse(0, size * 0.03, size * 0.31, size * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#e6f0f7";
  ctx.beginPath();
  ctx.roundRect(-size * 0.28, size * 0.2, size * 0.56, size * 0.5, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#102033";
  ctx.beginPath();
  ctx.arc(-size * 0.16, -size * 0.16, size * 0.045, 0, Math.PI * 2);
  ctx.arc(size * 0.16, -size * 0.16, size * 0.045, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#102033";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -size * 0.08, size * 0.13, 0.15, Math.PI - 0.15);
  ctx.stroke();
  ctx.restore();
}

function drawStar(x, y, r, rotation) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.fillStyle = "#ffd166";
  ctx.strokeStyle = "#fff0a8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 === 0 ? r : r * 0.44;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function preparePlayerImage() {
  return new Promise((resolve) => {
    playerImage = null;
    if (!profile?.avatar) {
      resolve();
      return;
    }

    const img = new Image();
    img.onload = () => {
      playerImage = img;
      resolve();
    };
    img.onerror = () => resolve();
    img.src = profile.avatar;
  });
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  renderScale = dpr;
  canvas.width = Math.floor(rect.width * dpr);
  canvas.height = Math.floor(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (!game.running) {
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    game.player.x = width / 2;
    game.player.targetX = width / 2;
    game.player.y = height - 118;
  } else {
    const height = canvas.height / dpr;
    game.player.y = height - 118;
  }

  drawScene(0);
}

function setPlayerTarget(clientX) {
  const rect = canvas.getBoundingClientRect();
  game.player.targetX = clamp(clientX - rect.left, game.player.r + 12, rect.width - game.player.r - 12);
}

canvas.addEventListener("pointerdown", (event) => {
  pointerActive = true;
  canvas.setPointerCapture(event.pointerId);
  setPlayerTarget(event.clientX);
});

canvas.addEventListener("pointermove", (event) => {
  if (!pointerActive) return;
  setPlayerTarget(event.clientX);
});

canvas.addEventListener("pointerup", () => {
  pointerActive = false;
});

canvas.addEventListener("pointercancel", () => {
  pointerActive = false;
});

startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", startGame);
flushButton.addEventListener("click", triggerFlush);

pauseButton.addEventListener("click", () => {
  if (!game.running) return;
  game.paused = !game.paused;
  pauseButton.textContent = game.paused ? "▶" : "Ⅱ";
  updateHud();
  if (!game.paused) {
    lastFrame = performance.now();
  }
});

window.addEventListener("resize", resizeCanvas);
window.addEventListener("orientationchange", () => setTimeout(resizeCanvas, 180));
document.addEventListener("visibilitychange", () => {
  if (document.hidden && game.running) {
    game.paused = true;
    pauseButton.textContent = "▶";
    updateHud();
    drawScene(0);
  }
});

function random(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function distance(x1, y1, x2, y2) {
  return Math.hypot(x1 - x2, y1 - y2);
}

if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function roundRect(x, y, width, height, radius) {
    const r = Math.min(radius, Math.abs(width) / 2, Math.abs(height) / 2);
    this.moveTo(x + r, y);
    this.arcTo(x + width, y, x + width, y + height, r);
    this.arcTo(x + width, y + height, x, y + height, r);
    this.arcTo(x, y + height, x, y, r);
    this.arcTo(x, y, x + width, y, r);
    return this;
  };
}

showAuth();
