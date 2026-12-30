// Every word that a visitor can see stands here, so that other languages can follow.
const en = {
  description: 'Open a firework film and match the flash to the bang. Estimate the distance and keep each burst in a glass jar. Free and private.',
  preview: 'The app listens how late the bang comes and tells you how far away each burst was.',
  manifest: 'Film a firework, keep it in a jar. Match light and sound to estimate the distance.',
  previewAlt: 'A golden willow lights a jar on the windowsill.',
  missingTitle: 'This jar is empty. SkyJar',
  missingHead: 'This jar is empty',
  missingText: 'There is no page at this address.',
  missingBack: 'Go to SkyJar',
  metres: '{value} m',
  kilometres: '{value} km',
  timer: '{minutes}:{seconds}',
  temperature: '{value} °C',
  magnification: '{value}×',
  tell: '{name}. {distance}',
  statement: '{text}.',
  progress: '{seen}, {remaining}',
  pictureTrack: 'Picture',
  soundTrack: 'Sound',
  nameplate: 'SkyJar',
  newDesign: 'New design',
  classicDesign: 'Classic design',
  dayMode: 'Use light colours',
  nightMode: 'Use dark colours',
  fieldHead: 'Your own little sky.',
  fieldIntro: 'Open a firework film. Match the flash to the bang and keep each burst in a jar.',
  fieldSill: 'A jar glowing in the mountains. {name}. Press Enter to light it and use the arrow keys to turn it.',
  fieldFlat: 'A jar glowing in the mountains. {name}. Press Enter to light it.',
  flatSill: 'A jar on the windowsill. {name}. Press Enter to light it.',
  previous: 'Previous burst',
  next: 'Next burst',
  selected: '{name}, {distance} away. Sound delay {time}.',
  language: 'Language',
  cookie: 'If you change the design with the button at the top, a cookie remembers your choice for a year, in all Loadout apps. It holds nothing else, and changing back deletes it.',
  title: 'SkyJar. Film a firework, keep it in a jar',
  head: 'Film a firework. Keep it in a jar.',
  lead: 'Match the flash to the bang to see how far away each burst was.',
  open: 'Open a film',
  another: 'Open another film',
  example: 'See an example',
  made: 'These jars come from a computer-made film.',
  madeFilm: 'A computer program made this film, so nothing of it goes to your shelf.',
  drop: 'Drop the film here',
  dropHint: 'You can also drop a film anywhere on this page.',
  english: 'English',
  skip: 'Skip to the tool',
  noScript: 'SkyJar runs inside your browser, as a program in JavaScript. Please switch it on for this page.',
  anew: 'The page reloaded. Open the film again to continue. Saved jars are on your shelf.',
  flat: 'This device shows a drawing. Turning the jar and saving a clip need 3D.',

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
  farNoisy: 'There were too many bangs to tell them apart, so it has no distance.',
  farDenied: 'No bang fitted for you, so it has no distance.',
  farHeard: 'No bang fitted for you, so this evening has no distances.',
  farSilent: 'The film has no sound, so nobody can say how far away it was.',
  farStrange: 'SkyJar could not read the sound of this film, so nobody can say how far away it was.',
  wide: 'It was about {wide} wide.',
  high: 'It burst about {high} above the ground.',
  wideHigh: 'It was about {wide} wide and burst about {high} above the ground.',
  hear: 'Listen for its bang',
  hearAgain: 'Listen for its bang again',
  send: 'Send this jar',
  soundOn: 'Sound on',
  soundOff: 'Sound off',
  name: 'Give it a name',
  rename: 'Change the name',
  nameLabel: 'A name for this jar',
  nameKeep: 'Keep the name',
  nameHint: 'For example who stood next to you. Up to 40 letters.',
  dateLabel: 'The evening',
  fix: 'Something wrong?',
  kind: 'Wrong kind?',
  kindLabel: 'What it was',
  exact: 'How high was it?',
  exactAgain: 'Ground, zoom and cold',
  look: 'Look at the film again',
  keptAll: { one: 'It stands on your shelf now.', other: 'All {n} stand on your shelf now.' },
  notKept: 'Couldn’t save to this shelf. Save a picture before you leave.',
  back: 'Back',
  backToFilm: 'Back to your film',
  backToJars: 'Back to your jars',

  // Opening and reading a film
  opening: 'Opening the film',
  fetching: 'The example comes over the net: {k} percent',
  partHead: 'Which minute?',
  partText: 'Your film is {long} long. SkyJar reads 60 seconds at once. Pull the slider to the part with the best bursts.',
  partLabel: 'From {a} to {b}',
  partGo: 'Read this minute',
  hearing: 'Listening to the sound',
  helper: 'A part of SkyJar is still coming over the net.',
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
  // SkyJar is not sure of these. They stand pale on the time line until a person keeps them.
  checkPale: { one: 'The pale one is only a guess: keep it if it is real.', other: 'The pale ones are only guesses: keep the real ones.' },
  checkMaybeHead: { one: 'Maybe 1 burst', other: 'Maybe {n} bursts' },
  checkMaybeText: { one: 'SkyJar is not sure. If it is a burst, keep it.', other: 'SkyJar is not sure of any of them. Keep the real ones.' },
  checkMaybe: 'Maybe a burst at {t} seconds. Keep it?',
  checkKeep: 'Keep it',
  checkKept: '{name} counts now.',
  spotMaybe: 'Maybe a burst at {t} seconds',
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
  earNoisy: 'Too many bangs to tell them apart. Pull the white knob until you hear one just when the ringed burst opens.',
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
  stoppedHead: 'No burst so far',
  stoppedText: { one: 'You stopped after 1 second. Until then there was none.', other: 'You stopped after {n} seconds. Until then there was none.' },
  stoppedEarly: 'You stopped before SkyJar had looked at the film.',
  goOn: 'Go on',
  torn: { one: 'The film breaks off after 1 second. Maybe it was not copied completely.', other: 'The film breaks off after {n} seconds. Maybe it was not copied completely.' },
  trouble: {
    hevc: ['This browser cannot open the film', 'It is in HEVC, the format of newer phones. Open skyjar.deadlymind.com on the phone that filmed it: phones can play their own films. For your next film on an iPhone: Settings, Camera, Formats, Most Compatible.'],
    closed: ['This browser cannot open the film', 'It may be damaged or in a rare format. MP4 and MOV films straight from a phone work best.'],
    photo: ['That is a photo', 'SkyJar needs a film: only there the bang comes later than the light.'],
    other: ['That is not a film', 'Please choose a film from your phone or your camera, an MP4 or a MOV.'],
    empty: ['The file is empty', 'Maybe it was not copied completely. Please try the original.'],
    slow: ['The film does not open', 'Maybe it still lies in the cloud. Save it on this device first, then try again.'],
    broken: ['That went wrong', 'Something broke while the film was read. The film itself is as it was. Please try again.'],
    offline: ['No connection', 'The part of SkyJar that reads films has not come over the net yet. Please try again when the connection is back.'],
    example: ['The example did not come', 'It needs a connection the first time. Your own films work without one.'],
    link: ['This link holds no jar', 'Maybe a part of it got lost. Ask for it again, or film your own firework.'],
  },

  // A jar that came by link
  guestHead: 'A firework for you',
  guestText: 'Tap the jar to light it again.',
  guestOwn: 'Keep your own firework',
  guestKeep: 'Put it on my shelf',
  guestKept: 'It stands on your shelf.',

  // Sending
  sendHead: 'Send this jar',
  sendText: 'Your link includes the jar’s name, date and measurements. Your film stays here.',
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
  shelfText: 'This device keeps up to 400 jars and the last 400 you took away. A saved file includes the jars still on the shelf.',
  saveShelf: 'Save shelf as a file',
  readShelf: 'Open a shelf file',
  badShelf: 'Choose a SkyJar shelf file of up to 2 MB.',
  tooMany: 'These jars won’t fit. The limit is 400. Save the shelf before making room.',
  shelfAdded: { one: 'Added one jar.', other: 'Added {n} jars.' },
  allHere: 'All these jars are already here.',
  shelfLight: 'Light it: {name}',
  shelfRemove: 'Take away: {name}',
  shelfTake: 'Take away',
  shelfGone: '{name} is gone.',
  shelfUndo: 'Put it back',
  shelfFull: 'The shelf is full. We moved {name} to the list below the shelf.',
  noChange: 'Couldn’t change your shelf. Your saved jars are still there.',
  restoreJar: 'Put {name} back',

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
    'The distance comes from the time between light and bang, with the speed of sound for the temperature you give. It is about as good as five percent. Fireworks nearer than 100 metres can be 20 percent off.',
    'It shows a distance only when it is sure. Otherwise it lets you listen, or gives none.',
    'Width and height are rounded and say "about". Nobody knows the lens of every phone.',
  ],
  testHead: 'How it was tested',
  test: 'SkyJar found 18 of 26 clear bursts in four real films. In {evenings} computer-made evenings, {right} of {numbers} automatic distances were within 5% or 15 metres. Nobody measured distances in the real films or tried filming a show with SkyJar on a phone.',
  helpHead: 'How it works',
  helpOpen: 'Open a film. Choose a minute if the film is longer.',
  helpChoose: 'Check the rings around the bursts. Tap one we missed or take a wrong one away.',
  helpListen: 'Match the flash to the bang to estimate the distance. Name your jar and send it or keep it on your shelf.',
  privacyHead: 'Privacy',
  privacy: 'SkyJar loads the app and example from this site. Your film stays in your browser. The shelf keeps jar details and names on this device. Anyone you send a link to can read that jar’s details, including its name and date. A clip can include sound from the film.',
  footer: 'Made by Deadlymind. Free, without account and without ads.',
  code: 'GitHub',
  more: 'Loadout',
}
export const tested = { evenings: 136, right: 233, numbers: 241 }

// The diagnostic language wraps each table entry, including nested lists and labels.
const marked = typeof document !== 'undefined' && new URLSearchParams(location.search).get('test') === 'words'
function mark(value) {
  if (typeof value === 'string') return '⟦' + value + '⟧'
  if (Array.isArray(value)) return value.map(mark)
  return Object.fromEntries(Object.entries(value).map(([key, text]) => [key, mark(text)]))
}
export const words = marked ? mark(en) : en
export const locale = 'en-GB'
const numbers = new Intl.NumberFormat(locale)
const oneDecimal = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const plural = new Intl.PluralRules(locale)
const units = new Intl.ListFormat(locale, { type: 'unit', style: 'short' })
export const decimal = n => oneDecimal.format(n)
export const format = n => numbers.format(n === 0 ? 0 : n)
export const listOf = items => units.format(items.filter(Boolean))
export function say(key, values = {}) {
  let text = key.split('.').reduce((o, k) => o?.[k], words) ?? key
  if (text && typeof text === 'object' && 'other' in text && typeof text.other === 'string' && 'one' in text) text = text[plural.select(values.n)] ?? text.other
  return typeof text === 'string' ? text.replace(/\{(\w+)\}/g, (all, k) => typeof values[k] === 'number' ? format(values[k]) : values[k] ?? all) : text
}
export const capital = text => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1)

if (marked) {
  document.documentElement.dataset.marked = ''
  for (const el of document.querySelectorAll('[data-zoom]')) el.textContent = say('magnification', { value: Number(el.dataset.zoom) })
  for (const el of document.querySelectorAll('[data-say]')) el.textContent = say(el.dataset.say)
  for (const el of document.querySelectorAll('[data-say-label]')) el.setAttribute('aria-label', say(el.dataset.sayLabel))
  for (const el of document.querySelectorAll('[data-content]')) el.content = say(el.dataset.content)
  for (const [i, el] of [...document.querySelectorAll('.tips li')].entries()) {
    el.querySelector('h3').textContent = words.how[i][0]
    el.querySelector('p').textContent = words.how[i][1]
  }
  document.querySelectorAll('#can p').forEach((el, i) => { el.textContent = words.can[i] })
  if (document.querySelector('#tested')) document.querySelector('#tested').textContent = say('test', tested)
  document.body.dataset.dropText = say('drop')
}
