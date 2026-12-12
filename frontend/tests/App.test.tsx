import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';

describe('App', () => {
  it('redirects unauthenticated root visits to EventSphere sign-in page', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /sign in to eventsphere/i })).toBeInTheDocument();
    expect(screen.getByText(/discover\. book\. experience\./i)).toBeInTheDocument();
  });
});
