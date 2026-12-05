// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Island } from './Island'

describe('Island', () => {
  it('falls back to the flat drawing, with a spoken description, when WebGL is missing', () => {
    // jsdom has no WebGL, so the 3D chunk must not even be requested
    render(<Island level={4} levelName="Đảo rừng thưa" clusters={[2, 5]} />)
    const img = screen.getByRole('img', { name: 'Đảo cấp 4, Đảo rừng thưa, 9 cây, có hồ nước, 2 cụm chương đã hoàn thành' })
    expect(img.tagName.toLowerCase()).toBe('svg')
    expect(document.querySelector('canvas')).toBeNull()
  })
})
