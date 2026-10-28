/** The same projected ellipse is used by the particles and the three content stars. */
export const ORBIT_WIDTH = 1678
export const ORBIT_HEIGHT = 937
const tilt = (-29 * Math.PI) / 180
const cos = Math.cos(tilt)
const sin = Math.sin(tilt)
export function orbitPoint(angle: number, spread = 0) {
  const x = Math.cos(angle) * (636 + spread)
  const y = Math.sin(angle) * (190 + spread * 0.65)
  return { x: 813 + x * cos - y * sin, y: 553 + x * sin + y * cos }
}
