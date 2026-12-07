// main.js — match loop and rules: control, passing, shooting, tackling,
// restarts, goals, the clock and the full-time whistle.
import {
  PITCH, TEAMS, TUNING, VIEW, attackingGoal, clamp, distance, seededRandom,
} from './config.js';
import { InputState } from './input.js';
import {
  ballSpeed, kickBall, makeBall, passBallTo, settleBallAtOwner, stepLooseBall,
} from './ball-physics.js';
import {
  aiTarget, bestPassOption, createSquads, nearestPlayer, resetFormation, shotQuality,
} from './players-ai.js';
import { formatMatchClock, makeMatchStats, recordPossession } from './match-clock.js';
import { CrowdAudio } from './crowd-audio.js';
import { drawGoals, drawPitch, drawStadium } from './render-pitch.js';
import {
  FULLTIME_BUTTON, TITLE_BUTTONS, drawBall, drawBallTrail, drawBanner,
  drawFullTimeScreen, drawHud, drawParticles, drawPlayer, drawTitleScreen,
} from './render-players.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new InputState(canvas);
const audio = new CrowdAudio();
const random = seededRandom(987654321);

const DIFFICULTY = {
  Amateur: { speed: 0.88, press: 0.65, shot: 0.8 },
  Pro: { speed: 1.0, press: 1.0, shot: 1.0 },
  Legend: { speed: 1.1, press: 1.3, shot: 1.15 },
};

const state = {
  phase: 'title',
  paused: false,
  score: [0, 0],
  elapsed: 0,
  totalSeconds: 180,
  options: { minutes: 3, difficulty: 'Pro' },
  players: createSquads(),
  ball: makeBall(),
  controlled: null,
  charge: 0,
  charging: false,
  banner: null,
  freeze: 0,
  goalTimer: 0,
  nextKickoffTeam: 0,
  crowdExcitement: 0.15,
  particles: [],
  stats: makeMatchStats(),
  clockText: '00:00',
  halfAnnounced: false,
  keeperHold: 0,
  mouseActive: false,
  shotFreeze: false,
  time: 0,
};
window.__floodlight = state;

canvas.addEventListener('mousemove', () => { state.mouseActive = true; });

function difficulty() {
  return DIFFICULTY[state.options.difficulty];
}

function showBanner(text, sub, color, big, seconds) {
  state.banner = { text, sub, color, big, time: seconds || 1.6 };
}

function aimAngle(from) {
  if (state.mouseActive) return Math.atan2(input.mouse.y - from.y, input.mouse.x - from.x);
  const move = input.moveVector();
  if (move.x || move.y) return Math.atan2(move.y, move.x);
  return from.facing;
}

function startMatch() {
  state.score = [0, 0];
  state.elapsed = 0;
  state.totalSeconds = state.options.minutes * 60;
  state.stats = makeMatchStats();
  state.halfAnnounced = false;
  state.paused = false;
  for (const player of state.players) player.stamina = 1;
  kickoff(0, 'KICK OFF');
  state.phase = 'play';
  audio.unlock();
  audio.whistle(false);
}

function kickoff(team, label) {
  const striker = resetFormation(state.players, team);
  state.ball = makeBall();
  state.ball.owner = striker;
  state.ball.lastTouch = striker;
  striker.facing = TEAMS[team].attackDir === 1 ? 0 : Math.PI;
  state.controlled = team === 0
    ? striker
    : nearestPlayer(state.players, state.ball, (p) => p.team === 0 && p.role !== 'GK');
  state.freeze = 0.9;
  state.charge = 0;
  state.charging = false;
  showBanner(label, TEAMS[team].name + ' to kick off', '#ffffff', false, 1.4);
}

function spawnConfetti(x, y, count, colors) {
  for (let i = 0; i < count; i += 1) {
    state.particles.push({
      x: x + (random() - 0.5) * 220,
      y: y + (random() - 0.5) * 60,
      vx: (random() - 0.5) * 190,
      vy: -60 - random() * 190,
      size: 6 + random() * 8,
      color: colors[Math.floor(random() * colors.length)],
      rotation: random() * Math.PI,
      spin: (random() - 0.5) * 9,
      life: 2.4 + random() * 1.4,
      maxLife: 3.8,
    });
  }
}

function onGoal(scoringTeam) {
  state.score[scoringTeam] += 1;
  state.phase = 'goal';
  state.goalTimer = 3.0;
  state.nextKickoffTeam = 1 - scoringTeam;
  state.crowdExcitement = 1;
  const scorer = state.ball.lastTouch;
  showBanner(
    'GOAL!',
    TEAMS[scoringTeam].name + (scorer ? ' · ' + scorer.name + ' scores' : '')
      + '   ' + state.score[0] + ' - ' + state.score[1],
    scoringTeam === 0 ? '#22d3ee' : '#fb7185', true, 3.0,
  );
  const goal = attackingGoal(scoringTeam);
  spawnConfetti(goal.x, goal.y - 90, 130, ['#22d3ee', '#fde047', '#ffffff', '#fb7185', '#4ade80']);
  audio.cheer(true);
  audio.whistle(false);
}

function restartBall(kind, awardedTeam, x, y) {
  const taker = kind === 'goal-kick'
    ? state.players.find((p) => p.team === awardedTeam && p.role === 'GK')
    : nearestPlayer(state.players, { x, y }, (p) => p.team === awardedTeam && p.role !== 'GK');
  taker.x = clamp(x, PITCH.x + 16, PITCH.x + PITCH.width - 16);
  taker.y = clamp(y, PITCH.y + 16, PITCH.y + PITCH.height - 16);
  taker.vx = 0;
  taker.vy = 0;
  state.ball.x = taker.x + TEAMS[awardedTeam].attackDir * 20;
  state.ball.y = taker.y;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.height = 0;
  state.ball.vz = 0;
  state.ball.owner = taker;
  state.ball.lastTouch = taker;
  state.ball.intendedReceiver = null;
  taker.facing = TEAMS[awardedTeam].attackDir === 1 ? 0 : Math.PI;
  if (awardedTeam === 0) state.controlled = taker;
  state.freeze = 1.0;
  const labels = { throw: 'THROW-IN', corner: 'CORNER', 'goal-kick': 'GOAL KICK' };
  showBanner(labels[kind], TEAMS[awardedTeam].name + ' ball', '#ffffff', false, 1.2);
  audio.whistle(false);
}

function handleBallEvent(event) {
  if (!event) return;
  if (event === 'goal-0') onGoal(0);
  else if (event === 'goal-1') onGoal(1);
  else if (event === 'post') {
    audio.postPing();
    state.crowdExcitement = Math.max(state.crowdExcitement, 0.55);
    showBanner('OFF THE POST!', '', '#fde047', false, 1.1);
  } else if (event === 'out-side') {
    const lastTeam = state.ball.lastTouch ? state.ball.lastTouch.team : 0;
    const y = state.ball.y < PITCH.y ? PITCH.y + 14 : PITCH.y + PITCH.height - 14;
    restartBall('throw', 1 - lastTeam, clamp(state.ball.x, PITCH.x + 30, PITCH.x + PITCH.width - 30), y);
  } else if (event === 'out-end-0' || event === 'out-end-1') {
    const defendingTeam = event === 'out-end-0' ? 0 : 1;
    const lastTeam = state.ball.lastTouch ? state.ball.lastTouch.team : defendingTeam;
    if (lastTeam === defendingTeam) {
      const cornerX = defendingTeam === 0 ? PITCH.x + 18 : PITCH.x + PITCH.width - 18;
      const cornerY = state.ball.y < PITCH.y + PITCH.height / 2 ? PITCH.y + 18 : PITCH.y + PITCH.height - 18;
      restartBall('corner', 1 - defendingTeam, cornerX, cornerY);
    } else {
      const mouthX = defendingTeam === 0 ? PITCH.x + 70 : PITCH.x + PITCH.width - 70;
      restartBall('goal-kick', defendingTeam, mouthX, PITCH.y + PITCH.height / 2);
    }
  }
}

function doPass(passer, aim) {
  const receiver = bestPassOption(passer, state.players, aim);
  if (!receiver) return false;
  passBallTo(state.ball, passer, receiver);
  passer.facing = Math.atan2(receiver.y - passer.y, receiver.x - passer.x);
  if (passer.team === 0) audio.pass();
  return true;
}

function doShoot(shooter, angle, power) {
  const speed = 430 + power * 430;
  const lift = 60 + power * power * 330;
  kickBall(state.ball, angle, speed, lift, shooter);
  shooter.facing = angle;
  state.stats.shots[shooter.team] += 1;
  state.crowdExcitement = Math.max(state.crowdExcitement, 0.45);
  audio.kick(power);
}

function attemptTackle(tackler) {
  const carrier = state.ball.owner;
  if (!carrier || carrier.team === tackler.team || tackler.tackleCd > 0) return;
  tackler.tackleCd = 1.05;
  const dist = distance(tackler, carrier);
  tackler.facing = Math.atan2(carrier.y - tackler.y, carrier.x - tackler.x);
  tackler.vx += Math.cos(tackler.facing) * 190;
  tackler.vy += Math.sin(tackler.facing) * 190;
  audio.tackle();
  if (dist > 40) {
    tackler.stumble = 0.45;
    return;
  }
  const carrierSpeed = Math.hypot(carrier.vx, carrier.vy);
  let chance = 0.62 - carrierSpeed / 900 + (tackler.stamina - 0.5) * 0.2;
  if (tackler.team === 1) chance *= difficulty().press;
  if (random() < chance) {
    state.stats.tackles[tackler.team] += 1;
    state.ball.owner = tackler;
    state.ball.lastTouch = tackler;
    state.ball.intendedReceiver = null;
    carrier.stumble = 0.55;
    if (tackler.team === 0) state.controlled = tackler;
    showBanner('TACKLE WON', tackler.name + ' steps in', '#ffffff', false, 0.8);
  } else {
    tackler.stumble = 0.6;
  }
}

function moveToward(player, target, dt, sprint, speedScale) {
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const dist = Math.hypot(dx, dy);
  let speed = TUNING.aiSpeed * (speedScale || 1);
  if (sprint && player.stamina > 0.04) {
    speed = TUNING.sprintSpeed * 0.94 * (speedScale || 1);
    player.stamina = Math.max(0, player.stamina - TUNING.staminaDrain * dt);
  } else {
    player.stamina = Math.min(1, player.stamina + TUNING.staminaRegen * dt);
  }
  speed *= 0.72 + player.stamina * 0.28;
  if (player.stumble > 0) speed *= 0.25;
  const desiredX = dist > 6 ? (dx / dist) * Math.min(speed, dist * 4.2) : 0;
  const desiredY = dist > 6 ? (dy / dist) * Math.min(speed, dist * 4.2) : 0;
  const blend = Math.min(1, dt * 7);
  player.vx += (desiredX - player.vx) * blend;
  player.vy += (desiredY - player.vy) * blend;
  integratePlayer(player, dt);
}

function integratePlayer(player, dt) {
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = clamp(player.x, PITCH.x - 30, PITCH.x + PITCH.width + 30);
  player.y = clamp(player.y, PITCH.y - 6, PITCH.y + PITCH.height + 6);
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > 24) player.facing = Math.atan2(player.vy, player.vx);
  player.runPhase += speed * dt * 0.055;
}

function updateControlled(dt) {
  const player = state.controlled;
  if (!player) return;
  const move = input.moveVector();
  const wantSprint = input.sprinting && (move.x || move.y) && player.stamina > 0.03;
  let speed = wantSprint ? TUNING.sprintSpeed : TUNING.walkSpeed;
  speed *= 0.74 + player.stamina * 0.26;
  if (player.stumble > 0) speed *= 0.3;
  if (state.charging) speed *= 0.45;
  if (wantSprint) player.stamina = Math.max(0, player.stamina - TUNING.staminaDrain * dt);
  else player.stamina = Math.min(1, player.stamina + TUNING.staminaRegen * dt);
  const blend = Math.min(1, dt * 10);
  player.vx += (move.x * speed - player.vx) * blend;
  player.vy += (move.y * speed - player.vy) * blend;
  integratePlayer(player, dt);
  if (state.ball.owner === player && state.mouseActive && !move.x && !move.y) {
    player.facing = aimAngle(player);
  }
}

function updateCarrierAi(player, dt) {
  const goal = attackingGoal(player.team);
  player.decisionCd -= dt;
  if (player.role === 'GK') {
    state.keeperHold += dt;
    player.facing = TEAMS[player.team].attackDir === 1 ? 0 : Math.PI;
    if (state.keeperHold > 0.85) {
      state.keeperHold = 0;
      const mate = bestPassOption(player, state.players, player.facing)
        || nearestPlayer(state.players, goal, (p) => p.team === player.team && p.role === 'FW');
      if (mate) {
        passBallTo(state.ball, player, mate, 0.45);
        audio.kick(0.5);
      }
    }
    return;
  }
  const nearestOpp = nearestPlayer(state.players, player, (p) => p.team !== player.team);
  const pressure = nearestOpp ? distance(player, nearestOpp) : 999;
  if (player.decisionCd <= 0) {
    player.decisionCd = 0.35 + random() * 0.4;
    const quality = shotQuality(player);
    if (quality > 0.52 && random() < 0.75 * difficulty().shot) {
      const keeper = state.players.find((p) => p.team !== player.team && p.role === 'GK');
      const cornerY = goal.y + (keeper && keeper.y < goal.y ? 42 : -42);
      const angle = Math.atan2(cornerY - player.y, goal.x - player.x) + (random() - 0.5) * 0.07;
      doShoot(player, angle, clamp(0.45 + distance(player, goal) / 520, 0.45, 0.92));
      return;
    }
    if ((pressure < 82 && random() < 0.8) || random() < 0.16) {
      if (doPass(player, undefined)) return;
    }
  }
  // Dribble at goal, weaving away from the nearest defender.
  const weave = Math.sin(state.time * 2.1 + player.slot * 2.3) * 70;
  let target = { x: goal.x, y: goal.y + weave };
  if (nearestOpp && pressure < 110) {
    target = {
      x: player.x + TEAMS[player.team].attackDir * 130,
      y: player.y + (player.y < nearestOpp.y ? -95 : 95),
    };
  }
  target.y = clamp(target.y, PITCH.y + 30, PITCH.y + PITCH.height - 30);
  moveToward(player, target, dt, pressure > 90, player.team === 1 ? difficulty().speed : 1);
}

function updatePlayers(dt) {
  for (const player of state.players) {
    player.tackleCd = Math.max(0, player.tackleCd - dt);
    player.stumble = Math.max(0, player.stumble - dt);
    if (player.dive > 0) player.dive = Math.max(0, player.dive - dt * 1.7);
    if (player === state.controlled && player.team === 0 && state.ball.owner !== player) {
      updateControlled(dt);
      continue;
    }
    if (player === state.controlled && state.ball.owner === player) {
      updateControlled(dt);
      continue;
    }
    if (state.ball.owner === player) {
      updateCarrierAi(player, dt);
      continue;
    }
    const target = aiTarget(player, state);
    if (!target) continue;
    const scale = player.team === 1 ? difficulty().speed : 1;
    moveToward(player, target, dt, target.sprint, scale);
    if (target.press && state.ball.owner && distance(player, state.ball.owner) < 34) {
      attemptTackle(player);
    }
  }
}

function checkBallPickup() {
  const ball = state.ball;
  if (ball.owner) return;
  const speed = ballSpeed(ball);
  for (const player of state.players) {
    const dist = distance(player, ball);
    const isReceiver = ball.intendedReceiver === player;
    const reach = player.role === 'GK' ? 40 : isReceiver ? 31 : 24;
    if (dist > reach || ball.height > (player.role === 'GK' ? 44 : 30)) continue;
    if (player.role === 'GK' && ball.lastTouch && ball.lastTouch.team !== player.team && speed > 540) {
      // Strong shot: parry it away and dive for the cameras.
      player.dive = 1;
      player.diveDir = ball.y < player.y ? -1 : 1;
      const away = Math.atan2(ball.y - player.y, TEAMS[player.team].attackDir * 160);
      kickBall(ball, away, 330, 150, player);
      showBanner('SAVED!', player.name + ' parries it away', '#fde047', false, 1.1);
      audio.cheer(false);
      state.crowdExcitement = Math.max(state.crowdExcitement, 0.6);
      return;
    }
    if (speed > (isReceiver ? 660 : 440) && player.role !== 'GK') continue;
    const wasPass = Boolean(ball.intendedReceiver) && ball.lastTouch && ball.lastTouch.team === player.team;
    ball.owner = player;
    ball.intendedReceiver = null;
    ball.vx = 0;
    ball.vy = 0;
    ball.height = 0;
    ball.vz = 0;
    if (wasPass) state.stats.passes[player.team] += 1;
    if (player.role === 'GK' && ball.lastTouch && ball.lastTouch.team !== player.team) {
      player.dive = 1;
      player.diveDir = ball.y < player.y ? -1 : 1;
      showBanner('CLAIMED', player.name + ' holds on', '#ffffff', false, 0.9);
      audio.cheer(false);
    }
    ball.lastTouch = player;
    if (player.team === 0 && player.role !== 'GK') state.controlled = player;
    return;
  }
}

function handlePlayerActions(dt) {
  const me = state.controlled;
  if (input.wasPressed('p')) state.paused = !state.paused;
  if (input.wasPressed('m')) audio.toggleMute();
  if (state.paused || state.freeze > 0) return;

  if (input.wasPressed('q', 'tab')) {
    const candidates = state.players
      .filter((p) => p.team === 0 && p.role !== 'GK' && p !== me)
      .sort((a, b) => distance(a, state.ball) - distance(b, state.ball));
    if (candidates.length) state.controlled = candidates[0];
  }

  const iHaveBall = state.ball.owner === me;
  if (iHaveBall) {
    if (input.wasPressed('j', 'z')) doPass(me, aimAngle(me));
    const shootHeld = input.isHeld('k', 'x') || (input.mouse.down && performance.now() - input.mouse.downAt > 170);
    if (shootHeld) {
      state.charging = true;
      state.charge = clamp(state.charge + dt * 1.15, 0, 1);
    }
    if (state.charging && (input.wasReleased('k', 'x') || input.wasReleased('mouse-left'))) {
      doShoot(me, aimAngle(me), Math.max(0.22, state.charge));
      state.charging = false;
      state.charge = 0;
    }
    if (input.wasReleased('mouse-left') && !state.charging) {
      doPass(me, aimAngle(me));
    }
  } else {
    state.charging = false;
    state.charge = 0;
    if (input.wasPressed('l', 'c', 'mouse-right')) attemptTackle(me);
    if (input.wasPressed('j', 'z') && state.ball.owner && state.ball.owner.team === 1) {
      // J also closes down: sprint at the carrier for a beat.
      me.vx += Math.cos(Math.atan2(state.ball.owner.y - me.y, state.ball.owner.x - me.x)) * 120;
      me.vy += Math.sin(Math.atan2(state.ball.owner.y - me.y, state.ball.owner.x - me.x)) * 120;
    }
  }
}

function updatePlay(dt) {
  handlePlayerActions(dt);
  if (state.paused) return;
  state.elapsed += dt;
  state.clockText = formatMatchClock(state.elapsed, state.totalSeconds);
  if (!state.halfAnnounced && state.elapsed >= state.totalSeconds / 2) {
    state.halfAnnounced = true;
    showBanner('SECOND HALF', 'Legs are heavy. Stamina matters now.', '#ffffff', false, 1.6);
    audio.whistle(false);
  }
  if (state.elapsed >= state.totalSeconds) {
    state.phase = 'fulltime';
    state.clockText = '90:00';
    audio.whistle(true);
    audio.cheer(state.score[0] >= state.score[1]);
    if (state.score[0] > state.score[1]) {
      spawnConfetti(VIEW.width / 2, 220, 160, ['#22d3ee', '#fde047', '#ffffff', '#4ade80']);
    }
    return;
  }
  recordPossession(state.stats, state.ball.owner ? state.ball.owner.team : null, dt);
  if (state.freeze > 0) {
    state.freeze -= dt;
    if (state.ball.owner) settleBallAtOwner(state.ball, dt);
    return;
  }
  updatePlayers(dt);
  if (state.ball.owner) {
    settleBallAtOwner(state.ball, dt);
  } else {
    const event = stepLooseBall(state.ball, dt);
    if (event) handleBallEvent(event);
    else checkBallPickup();
  }
  const goalDist = Math.min(
    distance(state.ball, attackingGoal(0)), distance(state.ball, attackingGoal(1)),
  );
  if (goalDist < 240 && state.ball.owner) {
    state.crowdExcitement = Math.max(state.crowdExcitement, 0.4);
  }
}

function updateParticles(dt) {
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 300 * dt;
    p.vx *= 0.985;
    p.rotation += p.spin * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

function clicked(rect) {
  const m = input.mouse;
  return input.wasPressed('mouse-left')
    && m.x >= rect.x && m.x <= rect.x + rect.w
    && m.y >= rect.y && m.y <= rect.y + rect.h;
}

function updateMenus() {
  if (state.phase === 'title') {
    if (clicked(TITLE_BUTTONS.minutes)) {
      state.options.minutes = state.options.minutes === 2 ? 3 : state.options.minutes === 3 ? 5 : 2;
      audio.unlock(); audio.uiClick();
    }
    if (clicked(TITLE_BUTTONS.difficulty)) {
      const order = ['Amateur', 'Pro', 'Legend'];
      state.options.difficulty = order[(order.indexOf(state.options.difficulty) + 1) % 3];
      audio.unlock(); audio.uiClick();
    }
    if (clicked(TITLE_BUTTONS.play) || input.wasPressed('enter', ' ')) startMatch();
  } else if (state.phase === 'fulltime') {
    if (clicked(FULLTIME_BUTTON) || input.wasPressed('enter', 'r')) startMatch();
  }
}

function drawAimGuide() {
  const me = state.controlled;
  if (state.phase !== 'play' || !me || state.ball.owner !== me || !state.mouseActive) return;
  const angle = aimAngle(me);
  ctx.save();
  ctx.strokeStyle = 'rgba(253,224,71,0.75)';
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(state.ball.x, state.ball.y);
  ctx.lineTo(state.ball.x + Math.cos(angle) * 105, state.ball.y + Math.sin(angle) * 105);
  ctx.stroke();
  ctx.restore();
}

function draw() {
  drawStadium(ctx, state, state.time);
  drawPitch(ctx);
  drawGoals(ctx);
  drawBallTrail(ctx, state.ball);
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayer(ctx, player, state);
  drawBall(ctx, state.ball);
  drawAimGuide();
  drawParticles(ctx, state.particles);
  drawHud(ctx, state);
  drawBanner(ctx, state);
  if (state.phase === 'title') drawTitleScreen(ctx, state);
  if (state.phase === 'fulltime') drawFullTimeScreen(ctx, state);
}

// Deterministic staging for screenshots: ?shot=play|goal|title|end&seed=1
function stageShot(kind) {
  state.shotFreeze = true;
  state.mouseActive = true;
  input.mouse.x = 1130;
  input.mouse.y = 340;
  if (kind === 'title') {
    resetFormation(state.players, 0);
    state.ball = makeBall();
    state.phase = 'title';
    return;
  }
  if (kind === 'end') {
    resetFormation(state.players, 0);
    state.ball = makeBall();
    state.score = [3, 2];
    state.clockText = '90:00';
    state.stats.shots = [11, 9];
    state.stats.passes = [86, 74];
    state.stats.tackles = [14, 12];
    state.stats.possessionShare = [0.54, 0.46];
    state.phase = 'fulltime';
    spawnConfetti(VIEW.width / 2, 200, 90, ['#22d3ee', '#fde047', '#ffffff']);
    return;
  }
  // Live attacking scene: Harbor's striker shapes to shoot, 2-1 up late on.
  state.phase = 'play';
  state.score = [2, 1];
  state.totalSeconds = 180;
  state.elapsed = 134.4;
  state.clockText = formatMatchClock(state.elapsed, state.totalSeconds);
  const spots = [
    [150, 378], [330, 250], [300, 430], [360, 560], [560, 300], [610, 470], [905, 392],
    [1118, 378], [880, 255], [845, 430], [905, 545], [700, 330], [735, 500], [985, 300],
  ];
  state.players.forEach((player, index) => {
    player.x = spots[index][0];
    player.y = spots[index][1];
    player.vx = 0;
    player.vy = 0;
    player.facing = player.team === 0 ? -0.25 : Math.PI + 0.3;
    player.runPhase = index * 1.3;
    player.stamina = 0.82;
  });
  const striker = state.players[6];
  state.controlled = striker;
  state.ball = makeBall();
  state.ball.owner = striker;
  state.ball.lastTouch = striker;
  state.ball.x = striker.x + 24;
  state.ball.y = striker.y - 4;
  state.charge = 0.52;
  state.crowdExcitement = 0.55;
  if (kind === 'goal') {
    state.score = [3, 1];
    state.ball.owner = null;
    state.ball.x = PITCH.x + PITCH.width + 14;
    state.ball.y = 392;
    state.ball.height = 18;
    state.charge = 0;
    state.crowdExcitement = 1;
    showBanner('GOAL!', 'Harbor Lights · Vale scores   3 - 1', '#22d3ee', true, 3);
    spawnConfetti(1040, 300, 150, ['#22d3ee', '#fde047', '#ffffff', '#fb7185', '#4ade80']);
    state.players[7].dive = 0.8;
    state.players[7].diveDir = 1;
  }
}

const params = new URLSearchParams(window.location.search);
if (params.get('shot')) stageShot(params.get('shot'));
else resetFormation(state.players, 0);

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  state.time += dt;
  if (input.pressed.size) audio.unlock();
  if (!state.shotFreeze) {
    updateMenus();
    if (state.phase === 'play') updatePlay(dt);
    else if (state.phase === 'goal') {
      state.goalTimer -= dt;
      if (!state.ball.owner) stepLooseBall(state.ball, dt);
      for (const player of state.players) {
        player.runPhase += dt * 6;
        if (player.team === (state.nextKickoffTeam === 0 ? 1 : 0)) player.y += Math.sin(state.time * 8 + player.slot) * dt * 14;
      }
      if (state.goalTimer <= 0) {
        state.phase = 'play';
        kickoff(state.nextKickoffTeam, 'KICK OFF');
      }
    }
  }
  if (state.banner && !state.shotFreeze) {
    state.banner.time -= dt;
    if (state.banner.time <= 0) state.banner = null;
  }
  state.crowdExcitement = Math.max(0.12, state.crowdExcitement - dt * 0.16);
  updateParticles(state.shotFreeze ? dt * 0.25 : dt);
  draw();
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
