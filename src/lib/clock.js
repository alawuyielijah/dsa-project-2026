export function createClock({ start = new Date() } = {}) {
  let current = new Date(start);
  return {
    now: () => new Date(current),
    set: (date) => { current = new Date(date); },
    advance: (ms) => { current = new Date(current.getTime() + ms); },
  };
}

export const systemClock = createClock();