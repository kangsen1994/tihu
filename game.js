'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;
const GROUND_Y = H - 64;

const GRAVITY = 2400;
const JUMP_VELOCITY = -880;
const BASE_SPEED = 6;
const MAX_SPEED = 15;
const MIN_SPEED = 3;

const bike = {
  x: 170,
  y: GROUND_Y,
  vy: 0,
  wheelRadius: 19,
  wheelBase: 58,
  wheelRot: 0,
  pedal: 0,
  grounded: true,
  lean: 0,
};

let state = 'ready';
let speed = BASE_SPEED;
let distance = 0;
let best = 0;
let obstacles = [];
let clouds = [];
let trees = [];
let spawnTimer = 0.9;
let lastTime = 0;
let crashAt = 0;

try {
  best = Number(localStorage.getItem('tihu-best') || 0);
} catch (err) {
  best = 0;
}

function initScenery() {
  clouds = [];
  for (let i = 0; i < 5; i++) {
    clouds.push({
      x: Math.random() * W,
      y: 28 + Math.random() * 88,
      s: 0.6 + Math.random() * 0.8,
      v: 0.25 + Math.random() * 0.35,
    });
  }
  trees = [];
  for (let i = 0; i < 5; i++) {
    trees.push({ x: i * 230 + Math.random() * 120, h: 42 + Math.random() * 34 });
  }
}

initScenery();

const keys = {};

window.addEventListener('keydown', (event) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
    event.preventDefault();
  }
  keys[event.code] = true;
  if (event.code === 'Space' || event.code === 'ArrowUp') {
    if (state === 'ready') start();
    else if (state === 'playing') jump();
    else restart();
  }
  if (event.code === 'KeyR') restart();
});

window.addEventListener('keyup', (event) => {
  keys[event.code] = false;
});

canvas.addEventListener('pointerdown', () => {
  if (state === 'ready') start();
  else if (state === 'playing') jump();
  else restart();
});

function start() {
  state = 'playing';
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

function restart() {
  resetGame();
  start();
}

function resetGame() {
  bike.y = GROUND_Y;
  bike.vy = 0;
  bike.grounded = true;
  bike.wheelRot = 0;
  bike.pedal = 0;
  bike.lean = 0;
  speed = BASE_SPEED;
  distance = 0;
  obstacles = [];
  spawnTimer = 0.9;
  crashAt = 0;
}

function jump() {
  if (bike.grounded) {
    bike.vy = JUMP_VELOCITY;
    bike.grounded = false;
  }
}

function loop(now) {
  if (state !== 'playing') return;
  let dt = (now - lastTime) / 1000;
  lastTime = now;
  if (dt > 0.05) dt = 0.05;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

function update(dt) {
  if (keys['ArrowLeft']) speed = Math.max(MIN_SPEED, speed - 9 * dt);
  if (keys['ArrowRight']) speed = Math.min(MAX_SPEED, speed + 9 * dt);
  speed = Math.min(MAX_SPEED, speed + dt * 0.35);

  bike.vy += GRAVITY * dt;
  bike.y += bike.vy * dt;
  if (bike.y >= GROUND_Y) {
    bike.y = GROUND_Y;
    bike.vy = 0;
    bike.grounded = true;
  }

  const wheelCircumference = 2 * Math.PI * bike.wheelRadius;
  bike.wheelRot += (speed * 60 * dt / wheelCircumference) * Math.PI * 2;
  bike.pedal += speed * dt * 1.7;
  bike.lean = bike.grounded ? Math.sin(bike.pedal * 2) * 0.03 : -0.09;

  distance += speed * dt * 12;

  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnObstacle();
    const gap = Math.max(0.45, 1.0 + Math.random() * 1.0 - distance / 5000);
    spawnTimer = gap;
  }

  for (const obstacle of obstacles) {
    obstacle.x -= speed * 60 * dt;
  }
  obstacles = obstacles.filter((obstacle) => obstacle.x > -140);

  for (const cloud of clouds) {
    cloud.x -= cloud.v * speed * 10 * dt;
    if (cloud.x < -140) {
      cloud.x = W + 140;
      cloud.y = 28 + Math.random() * 88;
      cloud.s = 0.6 + Math.random() * 0.8;
    }
  }

  for (const tree of trees) {
    tree.x -= speed * 10 * dt;
    if (tree.x < -90) {
      tree.x = W + Math.random() * 240;
      tree.h = 42 + Math.random() * 34;
    }
  }

  if (collides()) {
    gameOver();
  }
}

function spawnObstacle() {
  const types = ['rock', 'crate', 'barrier'];
  const type = types[Math.floor(Math.random() * types.length)];
  let w = 42;
  let h = 34;
  if (type === 'rock') {
    w = 46;
    h = 32;
  } else if (type === 'crate') {
    w = 42;
    h = 42;
  } else {
    w = 56;
    h = 38;
  }
  obstacles.push({ type, x: W + 70, y: GROUND_Y - h, w, h });
}

function collides() {
  const boxX = bike.x - bike.wheelBase / 2 + 6;
  const boxW = bike.wheelBase - 12;
  const boxY = bike.y - 64;
  const boxH = 62;
  for (const obstacle of obstacles) {
    if (
      boxX < obstacle.x + obstacle.w &&
      boxX + boxW > obstacle.x &&
      boxY < obstacle.y + obstacle.h &&
      boxY + boxH > obstacle.y
    ) {
      return true;
    }
  }
  return false;
}

function gameOver() {
  state = 'over';
  crashAt = performance.now();
  const score = Math.floor(distance);
  if (score > best) {
    best = score;
    try {
      localStorage.setItem('tihu-best', String(best));
    } catch (err) {
      best = score;
    }
  }
}

function draw() {
  drawSky();
  drawClouds();
  drawHills();
  drawTrees();
  drawGround();
  drawObstacles();
  drawBike();
  drawHud();
  if (state === 'ready') drawReady();
  if (state === 'over') drawOver();
}

function drawSky() {
  const gradient = ctx.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, '#6fb7dd');
  gradient.addColorStop(0.7, '#c9ecfb');
  gradient.addColorStop(1, '#eaf8ff');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(255, 236, 170, 0.9)';
  ctx.beginPath();
  ctx.arc(W - 120, 70, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 236, 170, 0.25)';
  ctx.beginPath();
  ctx.arc(W - 120, 70, 52, 0, Math.PI * 2);
  ctx.fill();
}

function drawClouds() {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  for (const cloud of clouds) {
    const s = cloud.s;
    ctx.beginPath();
    ctx.arc(cloud.x, cloud.y, 18 * s, 0, Math.PI * 2);
    ctx.arc(cloud.x + 20 * s, cloud.y + 4 * s, 14 * s, 0, Math.PI * 2);
    ctx.arc(cloud.x - 20 * s, cloud.y + 5 * s, 13 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHills() {
  ctx.fillStyle = '#8fb996';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(W * 0.2, GROUND_Y - 90, W * 0.45, GROUND_Y);
  ctx.quadraticCurveTo(W * 0.7, GROUND_Y - 70, W, GROUND_Y);
  ctx.closePath();
  ctx.fill();
}

function drawTrees() {
  for (const tree of trees) {
    const baseY = GROUND_Y + 2;
    ctx.fillStyle = '#6b4226';
    ctx.fillRect(tree.x - 4, baseY - tree.h * 0.5, 8, tree.h * 0.5);
    ctx.fillStyle = '#2f7d4f';
    ctx.beginPath();
    ctx.moveTo(tree.x, baseY - tree.h);
    ctx.lineTo(tree.x + 22, baseY - tree.h * 0.35);
    ctx.lineTo(tree.x - 22, baseY - tree.h * 0.35);
    ctx.closePath();
    ctx.fill();
  }
}

function drawGround() {
  ctx.fillStyle = '#3a7d44';
  ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
  ctx.fillStyle = '#2c5f35';
  ctx.fillRect(0, GROUND_Y, W, 5);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 3;
  const offset = distance % 70;
  for (let x = -offset; x < W; x += 70) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 26);
    ctx.lineTo(x + 26, GROUND_Y + 26);
    ctx.stroke();
  }
}

function drawObstacles() {
  for (const obstacle of obstacles) {
    if (obstacle.type === 'rock') drawRock(obstacle);
    else if (obstacle.type === 'crate') drawCrate(obstacle);
    else drawBarrier(obstacle);
  }
}

function drawRock(obstacle) {
  const { x, y, w, h } = obstacle;
  ctx.fillStyle = '#6c757d';
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x + w * 0.28, y + h * 0.25);
  ctx.lineTo(x + w * 0.6, y);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.28, y + h * 0.25);
  ctx.lineTo(x + w * 0.6, y);
  ctx.lineTo(x + w * 0.72, y + h * 0.4);
  ctx.closePath();
  ctx.fill();
}

function drawCrate(obstacle) {
  const { x, y, w, h } = obstacle;
  ctx.fillStyle = '#a9743b';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#7c4f21';
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y + h);
  ctx.moveTo(x + w, y);
  ctx.lineTo(x, y + h);
  ctx.stroke();
}

function drawBarrier(obstacle) {
  const { x, y, w, h } = obstacle;
  ctx.fillStyle = '#f4a261';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#e63946';
  const stripe = 12;
  for (let sx = x + 4; sx < x + w; sx += stripe * 2) {
    ctx.fillRect(sx, y + 4, stripe, h - 8);
  }
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  ctx.fillStyle = '#333';
  ctx.fillRect(x + 4, y + h, 5, 8);
  ctx.fillRect(x + w - 9, y + h, 5, 8);
}

function drawWheel(cx, cy, r, rotation) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(rotation);
  ctx.strokeStyle = '#9aa0a6';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();
    ctx.rotate(Math.PI / 2);
  }
  ctx.fillStyle = '#444';
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBike() {
  const x = bike.x;
  const y = bike.y;
  const r = bike.wheelRadius;
  const base = bike.wheelBase;
  const rearX = x - base / 2;
  const frontX = x + base / 2;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(bike.lean);
  ctx.translate(-x, -y);

  drawWheel(rearX, y - r, r, bike.wheelRot);
  drawWheel(frontX, y - r, r, bike.wheelRot);

  const seatX = x - 12;
  const seatY = y - r - 28;
  const handleX = x + 22;
  const handleY = y - r - 32;
  const crankX = x - 2;
  const crankY = y - r - 12;

  ctx.strokeStyle = '#d62828';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(rearX, y - r);
  ctx.lineTo(crankX, crankY);
  ctx.lineTo(seatX, seatY);
  ctx.moveTo(crankX, crankY);
  ctx.lineTo(handleX, handleY);
  ctx.lineTo(frontX, y - r);
  ctx.moveTo(seatX, seatY);
  ctx.lineTo(handleX, handleY);
  ctx.stroke();

  ctx.strokeStyle = '#2b2d42';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(handleX, handleY);
  ctx.lineTo(handleX + 9, handleY - 5);
  ctx.stroke();

  ctx.fillStyle = '#222';
  ctx.fillRect(seatX - 8, seatY - 4, 16, 5);

  const hipX = seatX;
  const hipY = seatY - 4;
  const shoulderX = seatX + 17;
  const shoulderY = seatY - 26;
  const headX = shoulderX + 5;
  const headY = shoulderY - 16;

  const pedalRadius = 10;
  for (let i = 0; i < 2; i++) {
    const angle = bike.pedal + i * Math.PI;
    const pedalX = crankX + Math.cos(angle) * pedalRadius;
    const pedalY = crankY + Math.sin(angle) * pedalRadius;
    ctx.strokeStyle = i === 0 ? '#1d3557' : '#457b9d';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo((hipX + pedalX) / 2 + 4, (hipY + pedalY) / 2);
    ctx.lineTo(pedalX, pedalY);
    ctx.stroke();
  }

  ctx.strokeStyle = '#f4a261';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(shoulderX, shoulderY);
  ctx.stroke();

  ctx.strokeStyle = '#e76f51';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY);
  ctx.lineTo(handleX + 7, handleY - 2);
  ctx.stroke();

  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath();
  ctx.arc(headX, headY, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e63946';
  ctx.beginPath();
  ctx.arc(headX, headY - 2, 12, Math.PI, 0);
  ctx.fill();

  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(headX + 5, headY - 1, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawHud() {
  ctx.fillStyle = 'rgba(8, 24, 38, 0.55)';
  ctx.fillRect(0, 0, W, 42);
  ctx.fillStyle = '#fff';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('距离 ' + Math.floor(distance) + ' m', 16, 27);
  ctx.textAlign = 'right';
  ctx.fillText('最高 ' + best + ' m', W - 16, 27);
}

function drawReady() {
  ctx.fillStyle = 'rgba(8, 24, 38, 0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = '700 34px system-ui, sans-serif';
  ctx.fillText('醍醐骑自行车', W / 2, H / 2 - 24);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('按空格 / 点击屏幕 开始骑行', W / 2, H / 2 + 16);
}

function drawOver() {
  ctx.fillStyle = 'rgba(8, 24, 38, 0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = '700 32px system-ui, sans-serif';
  ctx.fillText('摔倒了！', W / 2, H / 2 - 40);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('本次距离 ' + Math.floor(distance) + ' m　·　最高 ' + best + ' m', W / 2, H / 2 + 2);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('按 R / 空格 或点击屏幕 重新开始', W / 2, H / 2 + 40);
}

draw();
