// A part of the film, round and round, in the film's own element: nothing to wait for.
//
//   const round = new Round(video, { still, each, over }); round.play(from, to, best); round.stop()
//   round.video = another one, before the next play()
//   each(time) comes for every picture, over(n) after every round. `best`: the moment for a still picture.

export class Round {
  constructor(video, { still = false, each = () => {}, over = () => {} } = {}) {
    Object.assign(this, { video, still, each, over, turn: 0, alive: false })
    document.addEventListener('visibilitychange', () => { if (!this.alive) return; if (document.hidden) this.video.pause(); else this.video.play().catch(() => 0) })
  }
  async play(from, to, best = from) {
    const { video } = this, mine = ++this.turn
    this.alive = false; cancelAnimationFrame(this.wake)
    video.muted = true
    const stand = () => { video.pause(); video.currentTime = best; this.each(best) }
    if (this.still) return stand()
    video.currentTime = from; video.playbackRate = 1
    this.alive = true
    let n = 0
    const tick = () => {
      if (mine !== this.turn || !this.alive) return
      this.wake = requestAnimationFrame(tick)
      if (!video.seeking && (video.currentTime >= to || video.ended)) { video.currentTime = from; if (video.paused) video.play().catch(() => 0); this.over(++n); if (mine !== this.turn) return }
      this.each(video.seeking ? from : video.currentTime)
    }
    tick()
    try { await video.play() } catch { if (mine === this.turn) { this.alive = false; stand() } } // a phone that saves power plays nothing by itself
  }
  stop() { ++this.turn; if (!this.alive) return; this.alive = false; cancelAnimationFrame(this.wake); this.video.pause() }
}
