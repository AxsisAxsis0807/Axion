// Authored reference solutions, evaluator-only. Not model-generated.
export function scoreEvents(events) {
  const scored = new Set();
  for (const { id, hit } of events) if (hit === true) scored.add(id);
  return scored.size;
}
export function heldLanes(events) {
  const held = new Set();
  for (const { type, lane } of events) {
    if (type === 'reset') held.clear();
    else if (Number.isInteger(lane) && lane >= 0 && lane < 4) {
      if (type === 'down') held.add(lane);
      if (type === 'up') held.delete(lane);
    }
  }
  return [...held].sort((a, b) => a - b);
}
export function groupParticipants(ids, groupCount) {
  const groups = Array.from({ length: groupCount }, () => []);
  ids.forEach((id, i) => groups[i % groupCount].push(id));
  return groups;
}
export function elapsedMs(events) {
  let state = 'idle', start = 0, elapsed = 0;
  for (const { type, at } of events) {
    if (type === 'reset') { state = 'idle'; elapsed = 0; start = 0; }
    else if (type === 'start' && state === 'idle') { state = 'running'; start = at; }
    else if (type === 'pause' && state === 'running') { elapsed += at - start; state = 'paused'; }
    else if (type === 'resume' && state === 'paused') { start = at; state = 'running'; }
  }
  return elapsed + (state === 'running' ? events.at(-1).at - start : 0);
}
