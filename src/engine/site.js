// stato del montaggio: on = siamo in fase di montaggio; done = pezzi gia' a posto; floor = pavimento del piatto mentre e' smontato
export const SITE = { on: false, done: new Set(), floor: null, ground: null };
export const has = (t) => !SITE.on || SITE.done.has(t);
