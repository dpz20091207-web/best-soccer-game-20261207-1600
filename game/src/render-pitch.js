// render-pitch.js — stadium, animated crowd, marked pitch and goal frames.
import { GOAL, PITCH, TEAMS, VIEW, seededRandom } from './config.js';

const CROWD_COLORS = ['#f6d365', '#fda085', '#a8e063', '#89f7fe', '#fbc2eb', '#ffffff', '#ffd23f', '#7dd3fc'];

function buildCrowd(seed) {
  const random = seededRandom(seed);
  const fans = [];
  const bands = [
    { y0: 66, y1: 118 },   // top stand, under the scoreboard
    { y0: 640, y1: 694 },  // bottom stand
  ];
  for (const band of bands) {
    for (let row = 0; row < 4; row += 1) {
      for (let x = 26; x < VIEW.width - 20; x += 13) {
        fans.push({
          x: x + random() * 7,
          y: band.y0 + row * ((band.y1 - band.y0) / 4) + random() * 5,
          color: CROWD_COLORS[Math.floor(random() * CROWD_COLORS.length)],
          phase: random() * Math.PI * 2,
          scarf: random() < 0.3,
        });
      }
    }
  }
  return fans;
}

const FANS = buildCrowd(20261207);

export function drawStadium(ctx, state, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#0a1633');
  sky.addColorStop(0.45, '#12294d');
  sky.addColorStop(1, '#0a1a2e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Stand decks behind the crowd.
  ctx.fillStyle = '#1b3358';
  ctx.fillRect(0, 58, VIEW.width, 66);
  ctx.fillRect(0, 634, VIEW.width, 66);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let i = 0; i < 5; i += 1) {
    ctx.fillRect(0, 66 + i * 13, VIEW.width, 2);
    ctx.fillRect(0, 642 + i * 13, VIEW.width, 2);
  }

  drawCrowd(ctx, state, time);
  drawBanners(ctx);
  drawFloodlights(ctx);
}

function drawCrowd(ctx, state, time) {
  const excitement = state.crowdExcitement || 0;
  for (const fan of FANS) {
    const wave = Math.sin(time * 2.2 - fan.x * 0.012 + fan.phase) * (1 + excitement * 5);
    const bounce = excitement > 0.05
      ? Math.abs(Math.sin(time * 9 + fan.phase)) * 7 * excitement
      : Math.sin(time * 1.6 + fan.phase) * 0.8;
    const y = fan.y + wave * 0.35 - bounce;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, y, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(fan.x - 3.4, y + 3, 6.8, 5);
    if (fan.scarf && excitement > 0.25) {
      ctx.strokeStyle = fan.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fan.x - 6, y - 6 - bounce * 0.4);
      ctx.lineTo(fan.x + 6, y - 8 - bounce * 0.4);
      ctx.stroke();
    }
  }
}

function drawBanners(ctx) {
  ctx.save();
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = TEAMS[0].banner;
  ctx.fillRect(120, 96, 330, 26);
  ctx.fillStyle = '#bff3fb';
  ctx.fillText('HARBOR LIGHTS', 285, 115);
  ctx.fillStyle = TEAMS[1].banner;
  ctx.fillRect(830, 96, 330, 26);
  ctx.fillStyle = '#ffd7e0';
  ctx.fillText('NEON ROVERS', 995, 115);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('FLOODLIGHT DERBY', VIEW.width / 2, 688);
  ctx.restore();
}

function drawFloodlights(ctx) {
  for (const x of [70, VIEW.width - 70]) {
    const glow = ctx.createRadialGradient(x, 44, 4, x, 44, 190);
    glow.addColorStop(0, 'rgba(255,246,200,0.5)');
    glow.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 190, 0, 380, 240);
    ctx.fillStyle = '#dbeafe';
    for (let r = 0; r < 2; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        ctx.beginPath();
        ctx.arc(x - 24 + c * 16, 34 + r * 16, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

export function drawPitch(ctx) {
  const { x, y, width, height } = PITCH;
  // Apron and mowing stripes.
  ctx.fillStyle = '#1d7a3a';
  ctx.fillRect(x - 46, y - 14, width + 92, height + 28);
  const stripes = 14;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 ? '#239544' : '#1e8a3e';
    ctx.fillRect(x + (width / stripes) * i, y, width / stripes + 1, height);
  }
  // Worn centre and boxes get a lighter scuff.
  ctx.fillStyle = 'rgba(255,255,220,0.05)';
  ctx.beginPath();
  ctx.ellipse(x + width / 2, y + height / 2, 120, 74, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, width, height);
  line(ctx, x + width / 2, y, x + width / 2, y + height);
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  spot(ctx, x + width / 2, y + height / 2);

  drawBox(ctx, x, y, width, height, 1);
  drawBox(ctx, x, y, width, height, -1);

  // Corner arcs.
  for (const [cx, cy, start] of [
    [x, y, 0], [x + width, y, Math.PI / 2],
    [x + width, y + height, Math.PI], [x, y + height, Math.PI * 1.5],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 16, start, start + Math.PI / 2);
    ctx.stroke();
  }
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function spot(ctx, x, y) {
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawBox(ctx, x, y, width, height, side) {
  const goalX = side === 1 ? x : x + width;
  const centreY = y + height / 2;
  const boxDepth = 150;
  const boxHalf = 158;
  const sixDepth = 58;
  const sixHalf = 82;
  ctx.strokeRect(
    side === 1 ? goalX : goalX - boxDepth, centreY - boxHalf, boxDepth, boxHalf * 2,
  );
  ctx.strokeRect(
    side === 1 ? goalX : goalX - sixDepth, centreY - sixHalf, sixDepth, sixHalf * 2,
  );
  const penaltyX = goalX + side * 104;
  spot(ctx, penaltyX, centreY);
  ctx.beginPath();
  ctx.arc(penaltyX, centreY, 66, side === 1 ? -0.93 : Math.PI - 0.93, side === 1 ? 0.93 : Math.PI + 0.93);
  ctx.stroke();
}

export function drawGoals(ctx) {
  drawOneGoal(ctx, PITCH.x, -1);
  drawOneGoal(ctx, PITCH.x + PITCH.width, 1);
}

function drawOneGoal(ctx, lineX, outward) {
  const centreY = PITCH.y + PITCH.height / 2;
  const top = centreY - GOAL.mouth / 2;
  const backX = lineX + outward * GOAL.depth;
  // Net box with a simple mesh.
  ctx.fillStyle = 'rgba(240,248,255,0.20)';
  ctx.fillRect(Math.min(lineX, backX), top, GOAL.depth, GOAL.mouth);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i += 1) {
    const nx = lineX + outward * (GOAL.depth / 5) * i;
    line(ctx, nx, top, nx, top + GOAL.mouth);
  }
  for (let i = 1; i < 9; i += 1) {
    const ny = top + (GOAL.mouth / 9) * i;
    line(ctx, lineX, ny, backX, ny);
  }
  // Frame: back stanchions and the two posts on the line.
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  line(ctx, backX, top, backX, top + GOAL.mouth);
  line(ctx, lineX, top, backX, top);
  line(ctx, lineX, top + GOAL.mouth, backX, top + GOAL.mouth);
  for (const postY of [top, top + GOAL.mouth]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lineX, postY, GOAL.postRadius + 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}
