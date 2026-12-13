// Authored synthetic bugs; never use these implementations in production.
export function scoreEvents(events) {
  return events.filter(event => event.hit === true).length;
}
export function heldLanes(events) {
  let held = [];
  for (const { type, lane } of events) {
    if (type === 'reset') held = [];
    else if (Number.isInteger(lane) && lane >= 0 && lane < 4) {
      if (type === 'down') held.push(lane);
      if (type === 'up') held = [];
    }
  }
  return held.sort((a, b) => a - b);
}
export function groupParticipants(ids, groupCount) {
  const groups = Array.from({ length: groupCount }, () => []);
  groups[0].push(...ids);
  return groups;
}
export function elapsedMs(events) {
  let start = null, elapsed = 0;
  for (const { type, at } of events) {
    if (type === 'reset') { start = null; elapsed = 0; }
    else if (type === 'start' && start === null) start = at;
    if (start !== null) elapsed = at - start;
  }
  return elapsed;
}
