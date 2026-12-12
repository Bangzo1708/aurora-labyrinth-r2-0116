// Screenshot staging: ?shot=cover|ember|void|victory drops the fox mid-run
// in a real, seeded realm — explored map, walked trail, keys in paw,
// sentinels on patrol — so every screenshot is the game's own code rendering
// a genuine game state, never a mock-up.
import { markExplored, planRoute, startLevel } from './state.js';

function walkSolution(run, fraction) {
  const level = run.level;
  const path = level.solution;
  const upto = Math.max(2, Math.floor(path.length * fraction));
  level.visitedTrail = path.slice(0, upto);
  for (const cell of level.visitedTrail) {
    level.player.x = cell.x + 0.5;
    level.player.y = cell.y + 0.5;
    markExplored(level);
  }
  const here = path[upto - 1];
  level.player.cellX = here.x;
  level.player.cellY = here.y;
  level.player.facing = 1;
  level.steps = upto + 17;
  run.totalSteps = level.steps;
  return { path, upto };
}

function stagePickups(run, keysFound, gemsFound) {
  const level = run.level;
  level.keys.forEach((key, i) => { key.taken = i < keysFound; });
  level.keysHeld = keysFound;
  let taken = 0;
  for (const gem of level.gems) {
    gem.taken = taken < gemsFound;
    if (gem.taken) taken++;
  }
  level.gemsHeld = gemsFound;
  run.gemsBanked = gemsFound;
}

function stageSentinels(run, path, upto, chasing) {
  const level = run.level;
  level.sentinels.forEach((sentinel, i) => {
    const anchor = path[Math.min(path.length - 1, upto + 4 + i * 9)];
    if (anchor) {
      sentinel.x = anchor.x + 0.5;
      sentinel.y = anchor.y + 0.5;
    }
    sentinel.chasing = chasing && i === 0;
    sentinel.stunnedUntil = 0;
  });
}

export function stageScreenshot(run, shot) {
  if (shot === 'cover') {
    startLevel(run, 0);
    const { path, upto } = walkSolution(run, 0.48);
    stagePickups(run, 1, 6);
    stageSentinels(run, path, upto, true);
    run.score = 850;
    run.hearts = 3;
    run.level.seconds = 38;
    run.totalSeconds = 38;
    run.level.pulseFx = { x: run.level.player.x, y: run.level.player.y, born: 37.62 };
    run.message = 'Prism key 1/2 found — one more, then the EXIT opens!';
    run.messageUntil = 9999;
    const target = run.level.keys.find((key) => !key.taken) ?? run.level.exit;
    return planRoute(run, target.x, target.y);
  }
  if (shot === 'ember') {
    startLevel(run, 1);
    const { path, upto } = walkSolution(run, 0.55);
    stagePickups(run, 2, 9);
    stageSentinels(run, path, upto, true);
    run.score = 2140;
    run.hearts = 2;
    run.level.seconds = 61;
    run.totalSeconds = 61;
    run.level.pulseFx = { x: run.level.player.x, y: run.level.player.y, born: 60.55 };
    if (run.level.sentinels[0]) run.level.sentinels[0].stunnedUntil = 9999;
    run.message = 'Sentinel stunned — dash for the last key!';
    run.messageUntil = 9999;
    return [];
  }
  if (shot === 'void') {
    startLevel(run, 3);
    const { path, upto } = walkSolution(run, 0.64);
    stagePickups(run, 3, 13);
    stageSentinels(run, path, upto, true);
    run.score = 4875;
    run.hearts = 3;
    run.level.seconds = 88;
    run.totalSeconds = 88;
    // A dash streak behind the fox.
    run.level.player.trail = path.slice(Math.max(0, upto - 7), upto).map((cell, i) => ({
      x: cell.x + 0.5, y: cell.y + 0.5, born: 88 - (7 - i) * 0.06, dashing: true,
    }));
    run.message = 'All keys found — the EXIT portal is OPEN! ★';
    run.messageUntil = 9999;
    return planRoute(run, run.level.exit.x, run.level.exit.y);
  }
  if (shot === 'victory') {
    startLevel(run, 4);
    const { path } = walkSolution(run, 0.97);
    stagePickups(run, 4, 19);
    stageSentinels(run, path, path.length - 6, false);
    run.score = 9240;
    run.hearts = 2;
    run.level.seconds = 121;
    run.totalSeconds = 486;
    run.totalSteps = 612;
    run.gemsBanked = 71;
    run.level.clearBonus = 772;
    run.level.parBonus = 272;
    run.phase = 'victory';
    run.message = '';
    return [];
  }
  return null;
}
