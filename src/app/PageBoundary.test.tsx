// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { Suspense, lazy } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { PageBoundary } from './PageBoundary'

describe('PageBoundary', () => {
  it('offers a reload instead of a blank screen when a page chunk cannot be fetched', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const Broken = lazy(() => Promise.reject(new Error('Failed to fetch dynamically imported module')))
    render(
      <PageBoundary>
        <Suspense fallback={<p>Đang tải…</p>}>
          <Broken />
        </Suspense>
      </PageBoundary>,
    )
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Tải lại trang' })).toBeTruthy()
    spy.mockRestore()
  })
})
