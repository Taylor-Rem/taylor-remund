// Clear dimensions exclude the rim. Coordinates in the bench's 18 by 10 frame.
export const layouts = [
  { name: 'Turntable', w: 7.6, d: 3.8, note: 'The rim swings past the bench. Watch the locks.' },
  { name: 'Twin slides', w: 6.4, d: 6.2, note: 'The middle stays put. Try stopping the far wheel.' },
  { name: 'High shelf', w: 12, d: 5.4, note: 'Watch the lower bed clear the upper one.' },
  { name: 'Walk around', w: 13, d: 3.9, note: 'Both beds stay put. The visitor changes sides.' },
] as const;
export const ease = (n: number) => {
  const u = Math.min(1, Math.max(0, n));
  return u * u * (3 - 2 * u);
};
export function position(index: number, side: number, u: number) {
  const theta = Math.PI * u,
    q = side * Math.cos(theta);
  if (index === 0) return { x: side * 2.38 * Math.sin(theta), y: 0, z: 2.38 * q, yaw: theta };
  if (index === 1) return { x: side * -5.17, y: 0, z: 1.52 * q, yaw: 0 };
  if (index === 2) {
    const z = 1.66 + 1.49 * ease(u / 0.19) - 4.81 * ease((u - 0.75) / 0.25);
    return { x: 0, y: 1.36 * (1 - side * (1 - 2 * ease((u - 0.21) / 0.5))), z: side * z, yaw: 0 };
  }
  return { x: 0, y: 0, z: 2.53 * side, yaw: side === 1 ? 0 : Math.PI };
}
