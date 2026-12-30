# SkyJar

Film a firework, keep it in a jar. SkyJar watches your film, finds the bursts, and lets you bring light and bang together. The time between them says how far away each burst was. Then every burst burns in a glass jar on your windowsill, as often as you like.

Use it at https://skyjar.deadlymind.com

![A windowsill at night. In a glass jar burns a golden willow, its paper label says 790 metres away](share.jpg)

Everything happens in your browser. The film is never sent to anybody. The shelf stores jar measurements, colours, names and dates on this device. A shared link contains those details. The film stays in the browser. A clip can include sound from it.

## Two designs

Classic opens first. Choose **New design** for one jar against an alpine sky. Browse the bursts with the arrows under it. In that design you can switch between light and dark colours. Both designs share the same film reader, shelf and exports. Changing design with a film open leaves it in its tab. A shared link opens the sender’s design for this visit.

The switch stores a design cookie across Loadout apps for a year. Switching back clears it. After the first full visit, both designs work offline. Use the globe to choose one of 20 languages. Changing languages keeps the open film, the selected burst, sound timing, any unfinished name and the date. A link to a jar lets its recipient use their own language. After a successful visit the selected language and English are available offline.

## Keeping jars

The shelf holds 400 jars. **Take away** moves one into the recovery list below the shelf. It works after a reload. The oldest jar moves there when the shelf fills up, and restoring a jar to a full shelf moves another one out. The list remembers up to 400 removed jars. Clearing browser data removes both lists.

Choose **Save shelf as a file** to take the active jars to another device. **Open a shelf file** reads a SkyJar JSON file, keeps existing jars with matching IDs and refuses a file that would push the shelf over 400. Save a picture before leaving if the browser blocks storage. Reopen an unfinished film after a reload.

## What it does

1. **You open a film**, up to 60 seconds of it at once. While it is read, the bursts fly as small flowers onto a time line. You can already tap one yourself.
2. **You decide what a burst is.** SkyJar shows each one again in the film with a ring around it. A wrong one goes away with one tap. What it is not sure of stands pale until you keep it. A missing one you show with a tap, and you can pull the ring until it fits.
3. **Light and bang.** A short part of the film runs round and round. You pull the end of a thread along the sound until you hear the bang just when the burst opens. That is the distance: three seconds are about one kilometre. The other bursts of the evening follow.
4. **The jars.** Each burst with its kind, colours, distance and width. Give it a name, light it again, send it as a link, a picture or a short clip with its real bang.

## How it works

- **Pictures out of the film** (`src/box.js`, `src/take.js`, `src/reader.js`). MP4 and MOV files are opened by the page itself, and the browser decodes picture after picture. Other films are played and watched while they run. Only small pictures are used, 320 pixels long, and never the whole film at once.
- **The hand** (`src/steady.js`). The lamps and roofs of the picture show how the phone moved.
- **The bursts** (`src/film.js`, `src/arrive.js`, `src/burst.js`, `src/shape.js`, `src/kinds.js`). New light that opens from one point to all sides is a burst. A rocket, a lamp or a headlight does not do that, and light that comes again and again to the same few points is a lamp that blinks. How it grows and falls says what kind it was and how wide.
- **The bangs** (`src/sound.js`). A bang begins suddenly in all pitches. The finder looks for one distance, or two or three, that fits many bursts at the same time. Then it tries the same with burst times made by chance. If chance does nearly as well, the bangs say nothing, and SkyJar says so: "Too many bangs to tell them apart".
- **The burst that you tap** (`src/tapped.js`). From the tap the page goes back to the moment when the light at this place grew the most, and measures the new light around it.
- **Metres** (`src/metres.js`). Sound flies 331.3 metres in a second at 0 °C, and 0.6 metres more for every degree. The width comes from the angle of an ordinary phone lens.
- **The windowsill** (`src/sill.js`) is drawn with three.js, light, glass and shadows are computed. Without 3D the front jar is a drawing.

The heavy work runs beside the page (`src/worker.js`), so nothing freezes.

## How well it works

**Films of real fireworks.** The finder learned from films that other people had put online with free licences, and four more films were kept aside until the end and measured once. In all these were films of 13 real fireworks. None of them is in this repository.

| Four films that it had never seen | |
| --- | --- |
| Clear bursts found | 18 of 26 |
| Of all its finds, real ones | 82 % |
| Of the finds that it was sure of, real ones | 21 of 25 |

What it is not sure of stands pale on the time line, with the question "Maybe a burst. Keep it?". It is not counted, and it gets a jar only when you keep it.

In two of the four films the distances agree with each other within the film. Counted with the speed of sound at 5 °C: in a film of 26 seconds eight of nine bursts lie between 220 and 270 metres. In a longer one, seconds 40 to 100, seven of twelve lie between 866 and 912 metres, and the other five get no number. Nobody has measured the true distances there, and nobody has noted the temperature.

**Evenings made by a program.** Here the truth is known (`test/evening.mjs`): rockets with wind and smoke, five kinds of bursts, a shaking hand, street lamps, voices, music, echoes and firecrackers next door.

| The 40 evenings of `node test/all.mjs` | |
| --- | --- |
| Bursts found | 83 % |
| Things that were no burst | none |
| First light within one picture | 100 % |
| Main colour right | 91 % |
| Kind right | 81 % |

An older finder found 96 % here, but only 14 of the 26 clear bursts in the real films. It knew nothing but evenings like these. The one in the app was taught with real films, and I took the loss here for the gain there. In 136 other new evenings it found 548 of 643 bursts.

**The distance.** The app never guesses. In these 136 evenings it named 241 distances without asking, 233 of them were right, within 5 percent or 15 metres. In more than half of the evenings it was not sure enough and gave no number before a person had listened. In 108 of the 128 evenings with a bang to hear, the burst that it offers for listening had one of its own, and then the right bang was among the first three suggestions every time.

Firecrackers next to the phone fooled an older version. Now it gave no number in 160 evenings with nothing but firecrackers to hear. When ten bursts open within three seconds it still named four distances in 2 of 100 evenings, and they were wrong. Fireworks nearer than 100 metres can be 20 percent off.

**A tap on a burst.** Six real films of fireworks from Wikimedia Commons, 87 bursts, each one tapped at three moments, not quite in the middle: the first light was found within a tenth of a second in 240 of 261 cases. The size of the ring was right within a factor of two in 192 of them, so please look at it and pull it.

**What nobody knows yet.** Nobody has used SkyJar on a real evening with a phone in the hand. In the real films the finder alone sees too much or too little when the camera swings, when a whole town shoots, or when many bursts open at the same time. That is why the last word is yours. The numbers of the width are only as good as the guess that your phone has an ordinary lens of 26 millimetres and that you did not zoom. If you did, you can say so.

The whole way through the page was tried in Chrome, Firefox and WebKit (the engine of Safari) on computers without a graphics card, not on a real phone.

Also not tried on real devices: HEVC and HDR films of an iPhone, films with changing pictures per second, and phones that turn the sound down after a bang. The page has a sentence and a way out for each of them.

## Run it on your computer

You need Node.js 22 or newer for the small server. There is nothing to install and nothing to build.

```
node tools/serve.mjs
```

Then open http://localhost:4424.

## Tests

The read-only workflow on `next` runs the finder tests and Playwright in Chromium, Firefox and WebKit. It also tries both designs against the Caddy rules in a local container on the runner. The small WebM test film is an excerpt of the synthetic example.

`node test/shelf.mjs` checks shelf recovery, failed saves, two tabs, backup import and the numbers in shared links.

`node test/locale.mjs` compares the 20 word tables and checks counted phrases, placeholders and share pictures. On GitHub, `node tools/pages.mjs` writes the translated previews and manifests to `site/`. The browser tests use that folder through Caddy and read the published HTML as a document.

`node test/all.mjs` runs the detector and page tests in about a minute. Each measurement has a control, for example a finder that calls everything a burst: it has to fail.

`node test/all.mjs 700001 20` runs 20 other evenings and only shows the numbers.

`test/page.mjs` (a part of `all.mjs`) checks what does not need a film: that `index.html` says the same as `src/words.js`, that no sentence is left over, and the small helpers around the finder.

`tools/film.html` turns an evening of the program into a real film file. The example was made with it, too.

After changing words or files, run `node tools/page.mjs` and then `node tools/offline.mjs`. The first writes the words of the first screen into `index.html` and the translated install details into `locales/*.webmanifest`. Both designs share those files and the same installed app identity. The second writes the list that lets the app open without a connection.

## What is in here from others

- three.js 0.188 in `vendor`, MIT licence
- Outfit, DM Serif Display and Sora in `fonts`, SIL Open Font License

The film of the example is made by the program itself.
