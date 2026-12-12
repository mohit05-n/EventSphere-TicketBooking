import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';

describe('App', () => {
  it('renders EventSphere branding and tagline', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /eventsphere/i })).toBeInTheDocument();
    expect(screen.getByText(/discover\. book\. experience\./i)).toBeInTheDocument();
  });
});
