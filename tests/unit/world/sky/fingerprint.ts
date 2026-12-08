// A short, stable fingerprint of a value, for holding a large one in a small fixture: its JSON with every number to ten
// significant figures, hashed (FNV-1a, 32 bits). Used by state.test.ts to hold the whole SkyState in every weather at
// every quarter hour (sky-state-prints.json), and by whoever records that fixture again after a change meant to move it.

export function fingerprint(v: unknown): string {
  const s = JSON.stringify(v, (_k, x: unknown) => (typeof x === 'number' ? Number(x.toPrecision(10)) : x));
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}
