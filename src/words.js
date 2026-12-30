// Every word that a visitor can see stands here, so that other languages can follow.
export const words = {
  title: 'SkyJar. Film a firework, keep it in a jar',
  head: 'Film a firework. Keep it in a jar.',
  lead: 'SkyJar watches your film, listens how late the bang comes, and tells you how far away each burst was.',
  open: 'Open a film',
  another: 'Open another film',
  example: 'See an example',
  made: 'These jars come from a film that a computer program made.',
  drop: 'Drop the film here',

  navHow: 'How to film tonight',
  navShelf: 'Your shelf',
  sill: 'A windowsill at night with glass jars. In the front jar burns: {name}. Press Enter to light it, the arrow keys turn it.',

  // The bursts
  kinds: { round: 'burst', ring: 'ring', willow: 'willow', palm: 'palm', crackling: 'crackling burst' },
  colours: { red: 'red', orange: 'orange', gold: 'gold', yellow: 'yellow', green: 'green', turquoise: 'turquoise', blue: 'blue', violet: 'violet', pink: 'pink', white: 'white' },
  both: '{a} and {b} {kind}',
  single: '{a} {kind}',
  away: 'away',

  // The time line
  lineHead: 'The thread leads from the light to its bang',
  lineText: 'You see the light at once. The bang needs three seconds for every kilometre. The more a thread leans, the farther away the burst was.',
  line: 'The time line of the film. Above the bursts, below the sound.',
  spot: '{name} at {t} seconds, {far}',
  tellFar: '{name}: {far} away. The bang came {late} seconds after the light.',
  tellPlace: '{name}: about {far} away, like the others from the same place. Its own bang was not to be heard.',
  tellNot: '{name}: I am not sure which bang belongs to it, so it has no distance.',
  tellSilent: '{name}: the film has no sound, so nobody can say how far away it was.',
  wide: 'About {wide} wide.',
  high: 'It burst about {high} above the ground.',
  unknown: 'distance not known',
  seconds: '{t} s',

  footer: 'Made by Deadlymind. Free, without account and without ads.',
  code: 'The code on GitHub',
  more: 'More free apps',
}

export function say(key, values = {}) {
  let text = key.split('.').reduce((o, k) => o?.[k], words) ?? key
  if (text && typeof text === 'object' && 'other' in text) text = values.n === 1 ? text.one : text.other
  return typeof text === 'string' ? text.replace(/\{(\w+)\}/g, (all, k) => values[k] ?? all) : text
}
export const capital = text => text.charAt(0).toUpperCase() + text.slice(1)
