/** Tracks the start-up flow (intro, then information screen) per browser session. */

const BOOT_KEY = 'campus-os:booted'
const ENTER_KEY = 'campus-os:entered'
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

/** True once the reader pressed ENTER DASHBOARD on the information screen. */
export function enteredThisSession(): boolean {
  try {
    return sessionStorage.getItem(ENTER_KEY) === '1'
  } catch {
    return false
  }
}

export function markEntered() {
  try {
    sessionStorage.setItem(ENTER_KEY, '1')
  } catch {
    /* private mode: the information screen simply shows again next load */
  }
}

/** Used by Settings to play the intro again without reloading the app. */
export function requestBootReplay() {
  window.dispatchEvent(new Event(REPLAY_BOOT_EVENT))
}
