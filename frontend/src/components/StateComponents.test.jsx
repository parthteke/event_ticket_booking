import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EmptyState, ErrorState, LoadingState } from './StateComponents'

describe('shared state components', () => {
  it('exposes loading content as a status', () => {
    render(<LoadingState message="Loading account" />)

    expect(screen.getByRole('status')).toHaveTextContent('Loading account')
  })

  it('exposes errors as alerts', () => {
    render(<ErrorState message="Unable to load account" />)

    expect(screen.getByRole('alert')).toHaveTextContent('Unable to load account')
  })

  it('renders an empty-state title and description', () => {
    render(<EmptyState title="Nothing here" description="No records yet." />)

    expect(screen.getByRole('heading', { name: 'Nothing here' })).toBeInTheDocument()
    expect(screen.getByText('No records yet.')).toBeInTheDocument()
  })
})
