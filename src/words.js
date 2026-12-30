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
  skip: 'Skip to the tool',

  navHow: 'How to film tonight',
  navShelf: 'Your shelf',
  sill: 'A windowsill at night with glass jars. In the front jar burns: {name}. Press Enter to light it, the arrow keys turn it.',

  // The bursts
  kinds: { round: 'burst', ring: 'ring', willow: 'willow', palm: 'palm', crackling: 'crackling burst' },
  colours: { red: 'red', orange: 'orange', gold: 'gold', yellow: 'yellow', green: 'green', turquoise: 'turquoise', blue: 'blue', violet: 'violet', pink: 'pink', white: 'white' },
  both: '{a} and {b} {kind}',
  single: '{a} {kind}',
  away: 'away',
  awayWide: 'away, {wide} wide',

  // The time line
  lineHead: 'The thread leads from the light to its bang',
  lineText: 'You see the light at once. The bang needs three seconds for every kilometre. The more a thread leans, the farther away the burst was.',
  line: 'The time line of the film. Above the bursts, below the sound.',
  spot: '{name} at {t} seconds, {far}',
  spotFar: '{far} away',
  unknown: 'distance not known',
  seconds: '{t} s',

  // One jar
  far: '{far} away. The bang came {late} seconds after the light.',
  farPicked: '{far} away, as you heard it. The bang came {late} seconds after the light.',
  farNone: 'SkyJar is not sure which bang belongs to it, so it gives no distance.',
  farNoBang: 'There is no bang in the film that could belong to it, so it has no distance.',
  farHeard: 'No bang fitted for you, so this evening has no distances.',
  farSilent: 'The film has no sound, so nobody can say how far away it was.',
  farStrange: 'SkyJar could not read the sound of this film, so nobody can say how far away it was.',
  wide: 'It was about {wide} wide.',
  high: 'It burst about {high} above the ground.',
  wideHigh: 'It was about {wide} wide and burst about {high} above the ground.',
  hear: 'Listen for its bang',
  send: 'Send this jar',
  soundOn: 'Sound on',
  soundOff: 'Sound off',
  name: 'Give it a name',
  rename: 'Change the name',
  nameLabel: 'A name for this jar',
  nameKeep: 'Keep the name',
  nameHint: 'For example who stood next to you.',
  kind: 'Wrong kind?',
  kindLabel: 'What it was',
  exact: 'How high was it?',
  exactAgain: 'Ground, zoom and cold',
  look: 'Look at the film again',
  keptAll: { one: 'It stands on your shelf now.', other: 'All {n} stand on your shelf now.' },
  notKept: 'This browser does not keep them. They are gone when you close the page.',
  back: 'Back',
  backToFilm: 'Back to your film',

  // Opening and reading a film
  opening: 'Opening the film',
  partHead: 'Which minute?',
  partText: 'Your film is {long} long. SkyJar reads 60 seconds at once. Pull the slider to the part with the best bursts.',
  partLabel: 'From {a} to {b}',
  partGo: 'Read this minute',
  hearing: 'Listening to the sound',
  reading: 'Looking for bursts',
  readingFound: { one: '1 burst found', other: '{n} bursts found' },
  toGo: 'about {s} seconds to go',
  nearly: 'nearly done',
  measuring: 'Measuring the bursts',
  stop: 'Stop here',
  tapHead: 'One tap, please',
  tapText: 'Your browser wants a tap before it plays the film.',
  tapGo: 'Start',
  readingTap: 'Do you see one? Tap it in the picture, then SkyJar looks there again.',
  readingSilent: 'The film has no sound. You get the bursts, but no distances.',
  readingStrange: 'The sound of this film cannot be read. You get the bursts, but no distances.',

  // Are these the bursts?
  checkHead: { one: 'SkyJar sees 1 burst', other: 'SkyJar sees {n} bursts' },
  checkMany: 'SkyJar picked {n} bursts',
  checkMore: 'It saw more, these stand out.',
  checkText: { one: 'Is it wrong? Take it away. Is one missing? Show it.', other: 'Is one wrong? Take it away. Is one missing? Show it.' },
  checkShaky: 'The phone was swinging, so look closely.',
  checkWhich: '{name} at {t} seconds',
  checkWrong: 'Not a burst',
  checkRing: 'The ring does not fit',
  checkFar: { one: 'How far away was it?', other: 'How far away were they?' },
  checkFill: { one: 'Fill the jar', other: 'Fill the jars' },
  checkMissing: 'One is missing',
  checkGone: '{name} is gone.',
  checkNone: 'None of them is a burst',
  checkGoneAll: 'All are gone.',
  checkBack: 'Put them back',

  // A person shows a burst
  tapBurstHead: 'Tap the burst',
  tapBurstText: 'Let the film run or pull the slider. When the burst is wide open, tap its middle in the picture.',
  tapBurstTime: 'Place in the film',
  tapBurstKey: 'The picture of the film. Press Enter to put a ring in the middle, then move it with the arrow keys.',
  tapBurstWait: 'Looking when it opened',
  filmPlay: 'Let the film run slowly',
  filmStop: 'Stop the film',
  ringHead: 'Does the ring fit?',
  ringText: 'Pull its edge until the whole burst is inside. Then the width is right, and the colours too.',
  ringLabel: 'The ring around the burst. The arrow keys move it, plus and minus change its size.',
  ringKeep: 'This is it',

  // Light and bang
  earHead: 'Bring light and bang together',
  earText: 'Pull the white knob along the sound until you hear the bang just when the ringed burst opens.',
  earSure: 'SkyJar thinks that this bang belongs to the ringed burst. Do you hear it just when the light opens?',
  earSecond: 'Then another burst, now this one has the ring. Pull the white knob until you hear the bang just when it opens.',
  earSlider: 'How late the bang comes',
  earLate: '{t} s later',
  earFits: 'This one fits',
  earNext: 'Next bang',
  earNone: 'I hear no bang that fits',
  earHint: 'Nothing to hear? Turn the volume up. Headphones without a cable are often late, the loudspeaker is safer.',
  earWait: 'Cutting the part out of the film',

  // Ground and zoom
  exactHead: 'Where is the ground?',
  exactText: 'Pull the line to where the ground ends far away. Behind houses, guess. No ground in the picture? Leave the line alone.',
  exactLine: 'Height of the ground line',
  exactZoom: 'Zoom of the phone',
  exactCold: 'Degrees outside',
  exactColder: 'One degree colder',
  exactWarmer: 'One degree warmer',
  exactDone: 'Done',

  // When something goes wrong
  nothing: {
    dark: ['No burst in this film', 'The sky stays dark: nothing bright and new lights up in it. If you see a burst all the same, show it.'],
    light: ['No burst in this film', 'There is enough light, but nothing that opens from one point to all sides: lamps, headlights and bangers on the ground do not count. If you see a burst, show it.'],
    shaky: ['The picture moves too much', 'The phone was swinging, so all lights jump and SkyJar cannot tell a burst from a lamp. You can: show it one.'],
  },
  nothingShow: 'Show a burst myself',
  trouble: {
    hevc: ['This browser cannot open the film', 'It is in HEVC, the format of newer phones. Open skyjar.deadlymind.com on the phone that filmed it: phones can play their own films. For your next film on an iPhone: Settings, Camera, Formats, Most Compatible.'],
    closed: ['This browser cannot open the film', 'It may be damaged or in a rare format. MP4 and MOV films straight from a phone work best.'],
    photo: ['That is a photo', 'SkyJar needs a film: only there the bang comes later than the light.'],
    other: ['That is not a film', 'Please choose a film from your phone or your camera, an MP4 or a MOV.'],
    empty: ['The file is empty', 'Maybe it was not copied completely. Please try the original.'],
    slow: ['The film does not open', 'Maybe it still lies in the cloud. Save it on this device first, then try again.'],
    broken: ['That went wrong', 'Something broke while the film was read. The film itself is as it was. Please try again.'],
    example: ['The example did not come', 'It needs a connection the first time. Your own films work without one.'],
    link: ['This link holds no jar', 'Maybe a part of it got lost. Ask for it again, or film your own firework.'],
  },

  // A jar that came by link
  guestHead: 'A firework for you',
  guestText: 'Somebody kept it in this jar. Tap the jar to light it.',
  guestOwn: 'Keep your own firework',
  guestKeep: 'Put it on my shelf',
  guestKept: 'It stands on your shelf.',

  // Sending
  sendHead: 'Send this jar',
  sendText: 'The link holds only numbers: kind, colours, distance and the name. Your film stays here.',
  sendLink: 'Copy the link',
  sendCopied: 'The link is copied',
  sendShare: 'Send the link',
  sendCard: 'Save a picture',
  sendTall: 'Save a tall picture',
  sendClip: 'Save a short clip',
  sendClipWait: 'Making the clip, {k} percent',
  sendClipReady: 'The clip is ready.',
  sendClipGive: 'Send the clip',
  sendClipDone: 'The clip is saved',
  sendSaved: 'The picture is saved',
  sendFailed: 'That did not work. Please try again.',
  cardFoot: 'skyjar.deadlymind.com',

  // The shelf
  shelfHead: 'Your shelf',
  shelfText: 'The jars of your evenings. They stay on this device, only as numbers.',
  shelfLight: 'Light it: {name}',
  shelfRemove: 'Take away: {name}',
  shelfTake: 'Take away',
  shelfGone: '{name} is gone.',
  shelfUndo: 'Put it back',

  // Below
  howHead: 'How to film tonight',
  how: [
    ['Lean the phone against something', 'A wall, a rail, a rucksack. A picture that stands still helps most.'],
    ['Hold it sideways, with a bit of ground', 'Roofs or trees at the bottom edge show how high the bursts were.'],
    ['Do not zoom', 'If you did, say so afterwards. 2x is fine, 10x is not.'],
    ['Sound on, music far away', 'The bangs must be heard. Voices are fine, a loudspeaker next to you is not.'],
    ['One show at a time', 'Turn to one place in the sky. When the whole town shoots, bangs and lights get mixed up.'],
    ['30 seconds are enough', 'Start before the first rocket and let the film run on for some seconds after the last one.'],
  ],
  safe: 'Film from where you would watch anyway. Keep the distance that stands on the pack, never lean over a rocket, and leave duds alone.',

  canHead: 'What it can, and what it cannot',
  can: [
    'It finds bursts that open in the sky: round ones, rings, willows, palms and crackling ones. It does not find fountains and firecrackers on the ground.',
    'The distance comes from the time between light and bang, with the speed of sound for the temperature you give. It is about as good as five percent.',
    'It shows a distance only when it is sure. Otherwise it lets you listen, or gives none.',
    'Width and height are rounded and say "about". Nobody knows the lens of every phone.',
  ],
  testHead: 'How it was tested',
  test: 'Nobody has tried it with a real film of a firework yet. All tests ran with evenings that a computer program made: rockets with wind, smoke, shaking hands, voices and echoes. In {evenings} evenings that it had never seen, {right} of {numbers} distances that it gave without asking were right, within five percent or 15 metres. In about half of the evenings it had to ask for your ear. If your real evening goes wrong, please say so on GitHub.',
  privacyHead: 'Where your film goes',
  privacy: 'Nowhere. The film is read inside your browser and is never sent to anybody. The shelf keeps some numbers for each jar on this device, not the film. There is no account, and nobody counts you.',

  footer: 'Made by Deadlymind. Free, without account and without ads.',
  code: 'The code on GitHub',
  more: 'More free apps',
}
export const tested = { evenings: 134, right: 224, numbers: 232 }

export function say(key, values = {}) {
  let text = key.split('.').reduce((o, k) => o?.[k], words) ?? key
  if (text && typeof text === 'object' && 'other' in text && typeof text.other === 'string' && 'one' in text) text = values.n === 1 ? text.one : text.other
  return typeof text === 'string' ? text.replace(/\{(\w+)\}/g, (all, k) => values[k] ?? all) : text
}
export const capital = text => text.charAt(0).toUpperCase() + text.slice(1)
