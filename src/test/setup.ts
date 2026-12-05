/** jsdom gaps the UI tests rely on; node-environment tests skip all of this. */
import { afterEach } from 'vitest'

if (typeof window !== 'undefined') {
  const { cleanup } = await import('@testing-library/react')
  afterEach(() => cleanup())

  const dialog = window.HTMLDialogElement?.prototype
  if (dialog && !dialog.showModal) {
    dialog.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    dialog.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  }
  window.HTMLElement.prototype.scrollIntoView ??= function scrollIntoView() {}
  window.scrollTo = () => {}
}
