// One editing clock for photo frames, app frames and touches.
function createReplayClock(now = () => performance.now()) {
  let elapsed = 0, anchor = now(), paused = false;
  function read() { return elapsed + (paused ? 0 : Math.min(1200, Math.max(0, now() - anchor))); }
  return {
    read,
    reset() { elapsed = 0; anchor = now(); paused = false; },
    touch() { elapsed = read(); anchor = now(); paused = false; },
    pause() { elapsed = read(); anchor = now(); paused = true; }
  };
}

// Quantize both outputs to one 24fps timeline, including the ending hold.
// Sampling density, memory thinning and touch counts cannot change its length.
function replaySequence(frames, end, speed) {
  const fps = 24;
  const normalTicks = Math.max(4, 4 * Math.ceil((end + 1200) * fps / 4000));
  const count = normalTicks / speed;
  const ordered = frames.slice().sort((a, b) => a.time - b.time);
  if (!ordered.length) throw Error('No editing frames');
  let cursor = 0;
  const sequence = [];
  for (let tick = 0; tick < count; tick++) {
    const sourceTime = tick * 1000 * speed / fps;
    while (cursor + 1 < ordered.length && ordered[cursor + 1].time <= sourceTime) cursor++;
    const source = ordered[cursor];
    sequence.push({ ...source, source, tick, endTick: tick + 1 });
  }
  return sequence.map(({ source, ...frame }) => ({
    ...frame,
    timestamp: Math.round(frame.tick * 1000000 / fps),
    duration: Math.round(frame.endTick * 1000000 / fps) - Math.round(frame.tick * 1000000 / fps)
  }));
}
