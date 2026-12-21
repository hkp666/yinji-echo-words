import { CHAPTERS } from '../moon/levels.js';
import {
  initialRotations,
  validateChapter,
  solveChapter,
  resolveNodes,
  collectViewBounds,
  buildGraph,
  reachableFrom,
} from '../moon/engine.js';

for (const chapter of CHAPTERS) {
  console.log(`\n== ${chapter.label} ${chapter.title} ==`);
  const errors = validateChapter(chapter);
  console.log('errors:', errors);
  const solution = solveChapter(chapter, { collectAll: true });
  console.log('collectAll solution:', solution && {
    shards: solution.shards,
    totalShards: chapter.shards.length,
    actions: solution.actions.length,
    examined: solution.examined,
    rotations: solution.rotations,
  });
  if (solution) {
    for (const action of solution.actions) {
      if (action.type === 'move') console.log('  move ->', action.to, action.path.join(' > '));
      else console.log('  rotate', action.mechanism);
    }
  }
  const bounds = collectViewBounds(chapter);
  console.log('bounds', bounds);
  const nodes = resolveNodes(chapter, initialRotations(chapter));
  console.log('nodes', nodes.map((n) => `${n.id}(${n.x},${n.y},${n.z})@${n.screenX},${n.screenY}`).join(' '));
  console.log('initial reachable from start:', [...reachableFrom(chapter, initialRotations(chapter), chapter.start)].join(','));
  console.log('initial graph edges:', [...buildGraph(chapter, initialRotations(chapter)).graph.entries()].map(([id, set]) => `${id}:${[...set].join('|')}`).join(' '));
}
