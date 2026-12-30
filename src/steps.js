// The browser's back button goes one step back inside the app, and forward again.
//
//   const steps = new Steps({ save, show })
//     save()       everything that is needed to show the app once more as it is now
//     show(step)   shows it; answers false when that is not possible any more, then it is left out
//   steps.on()           a new step begins: call it before anything changes
//   steps.back(fits)     back to the nearest step behind this one that fits, without showing it
//   steps.behind, steps.ahead     what lies there, or null

export class Steps {
  constructor({ save, show }) {
    Object.assign(this, { save, show, list: [], at: 0 })
    // After a reload the old steps are gone, only their places in the browser are left.
    const old = history.state?.at
    if (old > 0) history.go(-old); else history.replaceState({ at: 0 }, '')
    addEventListener('popstate', ({ state }) => { if (state?.at === undefined) this.#stranger(); else if (state.at !== this.at) this.#move(state.at) })
  }
  get behind() { return this.list[this.at - 1] ?? null }
  get ahead() { return this.list[this.at + 1] ?? null }
  on() {
    this.list[this.at] = this.save()
    this.list.length = ++this.at
    history.pushState({ at: this.at }, '', location.pathname + location.search)
  }
  back(fits = () => true) {
    for (let i = this.at - 1; i >= 0; i--) if (this.list[i] && fits(this.list[i])) { history.go(i - this.at); this.at = i; return this.list[i] }
    return null
  }
  // Somebody has pressed back or forward.
  #move(to) {
    const way = Math.sign(to - this.at), from = this.at
    this.list[from] = this.save()
    for (let i = to; i >= 0 && i < this.list.length; i += way) {
      if (!this.list[i]) continue
      this.at = i // `show` may look around already
      if (this.show(this.list[i])) { if (i !== to) history.go(i - to); return }
    }
    this.at = from
    history.go(from - to)
  }
  // An address with another # in the same page: the browser has made a step of its own.
  #stranger() {
    this.list[this.at] = this.save()
    this.list.length = ++this.at
    history.replaceState({ at: this.at }, '')
  }
}
