// render-players.js — players, ball, scoreboard, banners and menu screens.
import { TEAMS, VIEW, clamp } from './config.js';

export const TITLE_BUTTONS = {
  play: { x: 490, y: 452, w: 300, h: 58 },
  minutes: { x: 340, y: 382, w: 280, h: 48 },
  difficulty: { x: 660, y: 382, w: 280, h: 48 },
};
export const FULLTIME_BUTTON = { x: 490, y: 520, w: 300, h: 56 };

export function drawBallTrail(ctx, ball) {
  ball.trail.forEach((point, index) => {
    const fade = 1 - index / ball.trail.length;
    ctx.fillStyle = 'rgba(255,255,255,' + (0.20 * fade).toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(point.x, point.y - point.height * 0.55, 8 * fade + 2, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function drawBall(ctx, ball) {
  // Ground shadow shrinks and drifts as the ball rises.
  const shadowScale = clamp(1 - ball.height / 160, 0.35, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x + ball.height * 0.18, ball.y + 7, 10 * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const lift = ball.height * 0.55;
  const radius = 9 + ball.height * 0.045;
  const bx = ball.x;
  const by = ball.y - lift;
  const gradient = ctx.createRadialGradient(bx - 3, by - 4, 2, bx, by, radius + 2);
  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(bx, by, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  for (let i = 0; i < 5; i += 1) {
    const angle = ball.spin + (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(angle) * radius * 0.58, by + Math.sin(angle) * radius * 0.58, radius * 0.20, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(bx, by, radius * 0.24, 0, Math.PI * 2);
  ctx.fill();
}

export function drawPlayer(ctx, player, state) {
  const team = TEAMS[player.team];
  const speed = Math.hypot(player.vx, player.vy);
  const stride = Math.sin(player.runPhase) * clamp(speed / 200, 0, 1.2);
  const diving = player.dive > 0;
  const diveOffset = diving ? player.diveDir * 20 * Math.sin(Math.min(1, player.dive) * Math.PI) : 0;

  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(player.x + 3, player.y + 13, 14, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (state.controlled === player && state.phase === 'play') {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 12, 19, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - 30);
    ctx.lineTo(player.x - 7, player.y - 40);
    ctx.lineTo(player.x + 7, player.y - 40);
    ctx.closePath();
    ctx.fill();
  }

  ctx.save();
  ctx.translate(player.x, player.y + diveOffset * 0.35);
  ctx.scale(1.14, 1.14);
  ctx.rotate(player.facing);
  if (diving) ctx.rotate(player.diveDir * 0.9);

  // Legs and boots, swinging with the run cycle.
  ctx.strokeStyle = team.socks;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const swing = stride * 9 * side;
    ctx.beginPath();
    ctx.moveTo(-4, side * 5);
    ctx.lineTo(-11 + swing, side * 7);
    ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(-13 + swing, side * 7, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Shorts and shirt with a bold readable stripe.
  ctx.fillStyle = team.shorts;
  roundRect(ctx, -9, -9, 11, 18, 4);
  ctx.fill();
  const shirt = player.role === 'GK' ? team.keeper : team.shirt;
  ctx.fillStyle = shirt;
  roundRect(ctx, -3, -12, 17, 24, 7);
  ctx.fill();
  ctx.fillStyle = player.role === 'GK' ? '#111827' : team.stripe;
  ctx.fillRect(3, -12, 5, 24);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.2;
  roundRect(ctx, -3, -12, 17, 24, 7);
  ctx.stroke();
  // Arms: keepers spread wide, outfielders pump as they run.
  ctx.strokeStyle = shirt;
  ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    const reach = player.role === 'GK' ? 17 : 12;
    const pump = player.role === 'GK' ? 2 : stride * 6 * side;
    ctx.beginPath();
    ctx.moveTo(8, side * 10);
    ctx.lineTo(8 + pump, side * reach);
    ctx.stroke();
    ctx.fillStyle = player.skin;
    ctx.beginPath();
    ctx.arc(8 + pump, side * reach, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Head with hair, set ahead of the shoulders.
  ctx.fillStyle = player.skin;
  ctx.beginPath();
  ctx.arc(13, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = player.hair;
  ctx.beginPath();
  ctx.arc(11.5, 0, 6.4, Math.PI * 0.55, Math.PI * 1.45);
  ctx.fill();
  ctx.restore();

  // Shirt number stays upright so kits read at a glance.
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(player.number), player.x - 1, player.y + 4);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function drawScoreboard(ctx, state) {
  const w = 470;
  const x = (VIEW.width - w) / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = 'rgba(7,17,36,0.92)';
  roundRect(ctx, x, 8, w, 52, 14);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, 8, w, 52, 14);
  ctx.stroke();

  ctx.fillStyle = TEAMS[0].shirt;
  roundRect(ctx, x + 14, 18, 34, 32, 7);
  ctx.fill();
  ctx.fillStyle = TEAMS[1].shirt;
  roundRect(ctx, x + w - 48, 18, 34, 32, 7);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText(TEAMS[0].short + '  ' + state.score[0] + ' - ' + state.score[1] + '  ' + TEAMS[1].short, VIEW.width / 2 - 52, 44);
  ctx.fillStyle = '#fde047';
  ctx.font = '900 25px ui-monospace, monospace';
  ctx.fillText(state.clockText, VIEW.width / 2 + 148, 44);
  ctx.restore();
}

export function drawHud(ctx, state) {
  drawScoreboard(ctx, state);
  if (state.phase !== 'play' && state.phase !== 'goal') return;
  // Stamina of the controlled player.
  const stamina = state.controlled ? state.controlled.stamina : 1;
  ctx.fillStyle = 'rgba(7,17,36,0.75)';
  roundRect(ctx, 22, VIEW.height - 34, 196, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('STAMINA', 32, VIEW.height - 18);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  roundRect(ctx, 96, VIEW.height - 27, 112, 10, 5);
  ctx.fill();
  ctx.fillStyle = stamina > 0.3 ? '#4ade80' : '#f87171';
  roundRect(ctx, 96, VIEW.height - 27, Math.max(4, 112 * stamina), 10, 5);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WASD move · Shift sprint · J pass · hold K shoot · L tackle · Q switch · mouse aims', VIEW.width / 2, VIEW.height - 16);

  if (state.charge > 0) {
    const bw = 240;
    ctx.fillStyle = 'rgba(7,17,36,0.8)';
    roundRect(ctx, (VIEW.width - bw) / 2, VIEW.height - 108, bw, 22, 9);
    ctx.fill();
    const grad = ctx.createLinearGradient((VIEW.width - bw) / 2, 0, (VIEW.width + bw) / 2, 0);
    grad.addColorStop(0, '#4ade80');
    grad.addColorStop(0.65, '#facc15');
    grad.addColorStop(1, '#ef4444');
    ctx.fillStyle = grad;
    roundRect(ctx, (VIEW.width - bw) / 2 + 4, VIEW.height - 104, (bw - 8) * clamp(state.charge, 0, 1), 14, 6);
    ctx.fill();
  }
  if (state.paused) {
    ctx.fillStyle = 'rgba(4,10,24,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText('Press P to resume', VIEW.width / 2, VIEW.height / 2 + 38);
  }
}

export function drawBanner(ctx, state) {
  if (!state.banner) return;
  const alpha = clamp(state.banner.time / 0.35, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = state.banner.color || '#ffffff';
  ctx.font = '900 ' + (state.banner.big ? 92 : 44) + 'px system-ui, sans-serif';
  ctx.fillText(state.banner.text, VIEW.width / 2, state.banner.big ? 330 : 250);
  if (state.banner.sub) {
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(state.banner.sub, VIEW.width / 2, (state.banner.big ? 330 : 250) + 44);
  }
  ctx.restore();
}

function drawButton(ctx, rect, label, primary) {
  ctx.fillStyle = primary ? '#0fb5c9' : 'rgba(255,255,255,0.12)';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.fill();
  ctx.strokeStyle = primary ? '#a5f3fc' : 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 2;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.stroke();
  ctx.fillStyle = primary ? '#04222b' : '#ffffff';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 7);
}

export function drawTitleScreen(ctx, state) {
  ctx.fillStyle = 'rgba(4,12,28,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 86px system-ui, sans-serif';
  ctx.fillText('FLOODLIGHT', VIEW.width / 2, 196);
  ctx.fillStyle = '#22d3ee';
  ctx.fillText('DERBY', VIEW.width / 2, 282);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText('Harbor Lights vs Neon Rovers · 7-a-side under the lights', VIEW.width / 2, 326);
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(226,232,240,0.92)';
  ctx.fillText('WASD / arrows move · Shift sprint · J pass · hold K to charge a shot', VIEW.width / 2, 356);
  drawButton(ctx, TITLE_BUTTONS.minutes, 'Match: ' + state.options.minutes + ' min', false);
  drawButton(ctx, TITLE_BUTTONS.difficulty, 'Rivals: ' + state.options.difficulty, false);
  drawButton(ctx, TITLE_BUTTONS.play, 'KICK OFF', true);
  ctx.fillStyle = 'rgba(226,232,240,0.85)';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('Mouse aims passes and shots · L tackles · Q switches player · P pauses · M mutes', VIEW.width / 2, 556);
  ctx.fillText('Shape the move: pass, press, and mind your stamina.', VIEW.width / 2, 584);
}

export function drawFullTimeScreen(ctx, state) {
  ctx.fillStyle = 'rgba(4,12,28,0.68)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde047';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, 196);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(TEAMS[0].name + '   ' + state.score[0] + ' - ' + state.score[1] + '   ' + TEAMS[1].name, VIEW.width / 2, 258);
  const verdict = state.score[0] > state.score[1]
    ? 'Harbor Lights take the derby!'
    : state.score[0] < state.score[1]
      ? 'Neon Rovers snatch it. Run it back?'
      : 'Honours even under the lights.';
  ctx.fillStyle = '#a5f3fc';
  ctx.font = '700 23px system-ui, sans-serif';
  ctx.fillText(verdict, VIEW.width / 2, 302);

  const stats = state.stats;
  const rows = [
    ['Shots', stats.shots[0], stats.shots[1]],
    ['Passes completed', stats.passes[0], stats.passes[1]],
    ['Tackles won', stats.tackles[0], stats.tackles[1]],
    ['Possession', Math.round(stats.possessionShare[0] * 100) + '%', Math.round(stats.possessionShare[1] * 100) + '%'],
  ];
  ctx.font = '700 20px system-ui, sans-serif';
  rows.forEach((row, index) => {
    const y = 356 + index * 38;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    roundRect(ctx, 390, y - 26, 500, 34, 9);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(String(row[1]), 520, y);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(row[0], VIEW.width / 2, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(row[2]), 760, y);
  });
  ctx.textAlign = 'center';
  drawButton(ctx, FULLTIME_BUTTON, 'PLAY AGAIN', true);
}
