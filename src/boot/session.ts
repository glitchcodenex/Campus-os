/** Tracks whether the boot intro has played in this browser session. */

const BOOT_KEY = 'campus-os:booted'
export const REPLAY_BOOT_EVENT = 'campus-os:replay-boot'

export function bootedThisSession(): boolean {
  try {
    return sessionStorage.getItem(BOOT_KEY) === '1'
  } catch {
    return false
  }
}

export function markBooted() {
  try {
    sessionStorage.setItem(BOOT_KEY, '1')
  } catch {
    /* private mode: the intro simply shows again next load */
  }
}

/** Used by Settings to play the intro again without reloading the app. */
export function requestBootReplay() {
  window.dispatchEvent(new Event(REPLAY_BOOT_EVENT))
}
