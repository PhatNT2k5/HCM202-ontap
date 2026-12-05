import { useState, type ReactNode } from 'react'
import { InstallGuide } from './InstallGuide'
import { promptInstall, usePwa } from './pwa'

/** "Cài app": the browser's own prompt when it has one, otherwise the how-to dialog. */
export function useInstall(): { available: boolean; start: () => Promise<void>; guide: ReactNode } {
  const pwa = usePwa()
  const [open, setOpen] = useState(false)
  const start = async () => {
    const prompted = await promptInstall()
    if (!prompted) setOpen(true)
  }
  return {
    available: !pwa.standalone,
    start,
    guide: <InstallGuide open={open} platform={pwa.platform} onClose={() => setOpen(false)} />,
  }
}
