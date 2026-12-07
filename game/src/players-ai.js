// players-ai.js — squad creation, off-ball runs, pressing and goalkeeping.
import {
  FORMATION, HAIR_TONES, PITCH, PLAYER_NAMES, SKIN_TONES, TEAMS,
  attackingGoal, clamp, distance, goalMouth, homeSpot,
} from './config.js';

export function createSquads() {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    FORMATION.forEach((slot, index) => {
      const home = homeSpot(team, slot);
      players.push({
        team, slot: index, role: slot.role, number: slot.number,
        name: PLAYER_NAMES[team][index],
        x: home.x, y: home.y, vx: 0, vy: 0, home,
        facing: TEAMS[team].attackDir === 1 ? 0 : Math.PI,
        stamina: 1, runPhase: index * 1.7, tackleCd: 0, decisionCd: 0,
        stumble: 0, dive: 0, diveDir: 0, skin: SKIN_TONES[index],
        hair: HAIR_TONES[(index + team * 3) % HAIR_TONES.length],
      });
    });
  }
  return players;
}

export function resetFormation(players, kickoffTeam) {
  for (const player of players) {
    player.x = player.home.x;
    player.y = player.home.y;
    player.vx = 0;
    player.vy = 0;
    player.stumble = 0;
    player.dive = 0;
    player.facing = TEAMS[player.team].attackDir === 1 ? 0 : Math.PI;
  }
  // The kickoff side's striker stands over the ball at the centre spot.
  const striker = players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  striker.x = PITCH.x + PITCH.width / 2 - TEAMS[kickoffTeam].attackDir * 24;
  striker.y = PITCH.y + PITCH.height / 2;
  return striker;
}

export function nearestPlayer(players, point, filter) {
  let best = null;
  let bestDist = Infinity;
  for (const player of players) {
    if (filter && !filter(player)) continue;
    const d = distance(player, point);
    if (d < bestDist) { bestDist = d; best = player; }
  }
  return best;
}

export function teamPlayers(players, team) {
  return players.filter((p) => p.team === team);
}

// Formation spot shifted toward the ball: the whole block slides with play,
// attackers stretch ahead when their team has it, defenders drop when not.
export function shiftedHome(player, ball, teamHasBall) {
  const dir = TEAMS[player.team].attackDir;
  const ballFx = (ball.x - PITCH.x) / PITCH.width;
  const slide = (ballFx - 0.5) * PITCH.width * 0.34;
  let x = player.home.x + slide;
  let y = player.home.y + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.16;
  if (teamHasBall && player.role !== 'GK') {
    x += dir * (player.role === 'FW' ? 95 : player.role === 'MF' ? 62 : 30);
    // Wingers hug the touchline to stretch the defence.
    if (player.role === 'MF') y += (player.home.y < PITCH.y + PITCH.height / 2 ? -1 : 1) * 46;
  }
  if (!teamHasBall && player.role === 'DF') x -= dir * 26;
  return {
    x: clamp(x, PITCH.x + 18, PITCH.x + PITCH.width - 18),
    y: clamp(y, PITCH.y + 20, PITCH.y + PITCH.height - 20),
  };
}

export function keeperTarget(keeper, ball) {
  const mouth = goalMouth(keeper.team);
  const dir = TEAMS[keeper.team].attackDir;
  const centreY = PITCH.y + PITCH.height / 2;
  const ballDist = Math.abs(ball.x - mouth.x);
  // Come off the line as the ball nears, track its angle across the mouth.
  const advance = clamp(120 - ballDist * 0.22, 14, 74);
  const angleShare = clamp((ball.y - centreY) / (PITCH.height / 2), -1, 1);
  return {
    x: mouth.x + dir * advance,
    y: clamp(centreY + angleShare * 62, centreY - 86, centreY + 86),
  };
}

// Where an AI player wants to be this tick. The match loop turns the target
// into velocity, stamina use and facing.
export function aiTarget(player, state) {
  const ball = state.ball;
  const owner = ball.owner;
  const myTeamHasBall = owner && owner.team === player.team;
  const opponentsHaveBall = owner && owner.team !== player.team;

  if (player.role === 'GK') {
    if (owner === player) return { x: player.x, y: player.y, sprint: false };
    const looseNear = !owner && distance(player, ball) < 120 && ball.height < 26;
    if (looseNear) return { x: ball.x, y: ball.y, sprint: true };
    return { ...keeperTarget(player, ball), sprint: false };
  }

  if (owner === player) return null; // carrier logic lives in the match loop

  if (ball.intendedReceiver === player) {
    return { x: ball.x + ball.vx * 0.22, y: ball.y + ball.vy * 0.22, sprint: true };
  }

  if (!owner) {
    // Loose ball: the closest two from each side chase, the rest hold shape.
    const chasers = teamPlayers(state.players, player.team)
      .filter((p) => p.role !== 'GK')
      .sort((a, b) => distance(a, ball) - distance(b, ball))
      .slice(0, 2);
    if (chasers.includes(player)) {
      return { x: ball.x + ball.vx * 0.18, y: ball.y + ball.vy * 0.18, sprint: true };
    }
    return { ...shiftedHome(player, ball, false), sprint: false };
  }

  if (myTeamHasBall) {
    // Support: offer a passing lane, forwards run beyond the carrier.
    const spot = shiftedHome(player, ball, true);
    if (player.role === 'FW' && owner.role !== 'FW') {
      spot.x += TEAMS[player.team].attackDir * 60;
    }
    return { ...spot, sprint: distance(player, spot) > 150 };
  }

  if (opponentsHaveBall) {
    // Pressing: nearest defender hunts the carrier, second man screens the
    // pass into midfield, everyone else marks goal-side of their home spot.
    const pressers = teamPlayers(state.players, player.team)
      .filter((p) => p.role !== 'GK')
      .sort((a, b) => distance(a, owner) - distance(b, owner));
    if (pressers[0] === player) {
      return { x: owner.x + owner.vx * 0.25, y: owner.y + owner.vy * 0.25, sprint: true, press: true };
    }
    if (pressers[1] === player) {
      const mouth = goalMouth(player.team);
      return {
        x: (owner.x + mouth.x) / 2, y: (owner.y + mouth.y) / 2, sprint: false,
      };
    }
    const spot = shiftedHome(player, ball, false);
    const mouth = goalMouth(player.team);
    spot.x += (mouth.x - spot.x) * 0.12;
    return { ...spot, sprint: distance(player, spot) > 170 };
  }

  return { ...shiftedHome(player, ball, false), sprint: false };
}

// Best passing option for an AI carrier: forward, open, and not offside-deep.
export function bestPassOption(carrier, players, aimAngle) {
  const dir = TEAMS[carrier.team].attackDir;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of players) {
    if (mate.team !== carrier.team || mate === carrier || mate.role === 'GK') continue;
    const dist = distance(carrier, mate);
    if (dist < 55 || dist > 460) continue;
    const forward = (mate.x - carrier.x) * dir;
    let openness = 220;
    for (const opp of players) {
      if (opp.team !== carrier.team) openness = Math.min(openness, distance(mate, opp));
    }
    let score = forward * 1.15 + openness * 1.3 - dist * 0.28;
    if (aimAngle !== undefined) {
      const angle = Math.atan2(mate.y - carrier.y, mate.x - carrier.x);
      let diff = Math.abs(angle - aimAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      score += (1.25 - diff) * 190;
    }
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

export function shotQuality(carrier) {
  const goal = attackingGoal(carrier.team);
  const dist = distance(carrier, goal);
  const angle = Math.abs(carrier.y - goal.y) / Math.max(1, Math.abs(carrier.x - goal.x));
  return clamp(1.15 - dist / 430 - angle * 0.35, 0, 1);
}
