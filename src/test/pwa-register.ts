/** Stand-in for vite-plugin-pwa's virtual module in tests: no service worker in jsdom. */
export function registerSW(): (reload?: boolean) => Promise<void> {
  return async () => {}
}
