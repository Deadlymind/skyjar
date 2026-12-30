// From pixels to metres: how high and how wide a burst was.
//
// The phone looked up, and nobody knows how much. The ground line tells it: far away, the ground
// is at eye height, however the phone was held.

export const speedOfSound = celsius => 331.3 + 0.606 * celsius // metres a second

// `angle`: how many degrees the picture spans along its longer side, without zoom. Phones film
// with 58 to 68. `zoom`: 2 for "2x". `ground`: the height of the ground line in the picture, in
// pixels from the top, or null.
export const focalOf = ({ width, height, angle = 64, zoom = 1 }) => zoom * Math.max(width, height) / 2 / Math.tan(angle * Math.PI / 360)

export function metres({ x, y, radius }, distance, view, eye = 1.6) {
  const f = focalOf(view), right = x - view.width / 2, up = view.height / 2 - y
  const long = Math.hypot(right, up, f) // from the lens to this pixel; the burst is on the same line
  const wide = 2 * radius * distance / long
  if (view.ground == null) return { wide, high: null }
  const tilt = Math.atan((view.ground - view.height / 2) / f)
  return { wide, high: eye + distance * (up * Math.cos(tilt) + f * Math.sin(tilt)) / long }
}
