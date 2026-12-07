// ball-physics.js — ball flight, friction, post bounces and goal detection.
import { BALL_RADIUS, GOAL, PITCH, TUNING, goalMouth } from './config.js';

export function makeBall() {
  return {
    x: PITCH.x + PITCH.width / 2,
    y: PITCH.y + PITCH.height / 2,
    vx: 0, vy: 0, height: 0, vz: 0,
    owner: null, lastTouch: null, intendedReceiver: null,
    spin: 0, trail: [],
  };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function kickBall(ball, angle, speed, lift, kicker) {
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = lift || 0;
  ball.owner = null;
  ball.intendedReceiver = null;
  if (kicker) ball.lastTouch = kicker;
}

export function passBallTo(ball, passer, receiver, leadSeconds) {
  const lead = leadSeconds === undefined ? 0.32 : leadSeconds;
  const tx = receiver.x + receiver.vx * lead;
  const ty = receiver.y + receiver.vy * lead;
  const dist = Math.hypot(tx - ball.x, ty - ball.y);
  const speed = Math.min(620, Math.max(300, dist * 1.55));
  kickBall(ball, Math.atan2(ty - ball.y, tx - ball.x), speed, dist > 330 ? 120 : 0, passer);
  ball.intendedReceiver = receiver;
  return dist;
}

function bounceOffPost(ball, postX, postY) {
  const dx = ball.x - postX;
  const dy = ball.y - postY;
  const dist = Math.hypot(dx, dy);
  const minDist = BALL_RADIUS + GOAL.postRadius;
  if (dist === 0 || dist >= minDist || ball.height > GOAL.barHeight) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  ball.x = postX + nx * minDist;
  ball.y = postY + ny * minDist;
  const dot = ball.vx * nx + ball.vy * ny;
  if (dot < 0) {
    ball.vx = (ball.vx - 2 * dot * nx) * 0.72;
    ball.vy = (ball.vy - 2 * dot * ny) * 0.72;
  }
  return true;
}

// Advances a loose ball. Returns an event string: 'goal-0' / 'goal-1' when a
// team scores, 'post', 'out-side', 'out-end-0' / 'out-end-1', or null.
export function stepLooseBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.height > 0 || ball.vz > 0) {
    ball.height += ball.vz * dt;
    ball.vz -= TUNING.gravity * dt;
    if (ball.height <= 0) {
      ball.height = 0;
      ball.vz = Math.abs(ball.vz) > 150 ? -ball.vz * 0.42 : 0;
      ball.vx *= 0.86;
      ball.vy *= 0.86;
    }
  }
  const drag = Math.exp(-TUNING.ballFriction * dt * (ball.height > 2 ? 0.25 : 1));
  ball.vx *= drag;
  ball.vy *= drag;
  if (ballSpeed(ball) < 4 && ball.height === 0) { ball.vx = 0; ball.vy = 0; }
  ball.spin += ballSpeed(ball) * dt * 0.045;
  ball.trail.unshift({ x: ball.x, y: ball.y, height: ball.height });
  if (ball.trail.length > 14) ball.trail.pop();

  const centreY = PITCH.y + PITCH.height / 2;
  for (const team of [0, 1]) {
    const mouth = goalMouth(team);
    const hitTop = bounceOffPost(ball, mouth.x, centreY - GOAL.mouth / 2);
    const hitBottom = bounceOffPost(ball, mouth.x, centreY + GOAL.mouth / 2);
    if (hitTop || hitBottom) return 'post';
  }

  const insideMouth = Math.abs(ball.y - centreY) < GOAL.mouth / 2 - 2;
  if (insideMouth && ball.height < GOAL.barHeight) {
    if (ball.x < PITCH.x - 6) return 'goal-1';
    if (ball.x > PITCH.x + PITCH.width + 6) return 'goal-0';
  }
  if (ball.y < PITCH.y - BALL_RADIUS || ball.y > PITCH.y + PITCH.height + BALL_RADIUS) {
    return 'out-side';
  }
  if (ball.x < PITCH.x - BALL_RADIUS) return 'out-end-0';
  if (ball.x > PITCH.x + PITCH.width + BALL_RADIUS) return 'out-end-1';
  return null;
}

export function dribbleSpot(player) {
  const reach = 20;
  return {
    x: player.x + Math.cos(player.facing) * reach,
    y: player.y + Math.sin(player.facing) * reach,
  };
}

export function settleBallAtOwner(ball, dt) {
  const spot = dribbleSpot(ball.owner);
  const pull = Math.min(1, dt * 18);
  ball.x += (spot.x - ball.x) * pull;
  ball.y += (spot.y - ball.y) * pull;
  ball.vx = ball.owner.vx;
  ball.vy = ball.owner.vy;
  ball.height = Math.max(0, ball.height - dt * 260);
  ball.vz = 0;
  ball.spin += Math.hypot(ball.owner.vx, ball.owner.vy) * dt * 0.05;
  ball.trail.unshift({ x: ball.x, y: ball.y, height: 0 });
  if (ball.trail.length > 14) ball.trail.pop();
}
