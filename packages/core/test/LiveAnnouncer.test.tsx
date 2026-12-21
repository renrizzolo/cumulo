import '@testing-library/jest-dom/vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  LiveAnnouncerProvider,
  useAnnounce,
  useOptionalAnnounce,
} from '../src/components/LiveAnnouncer.js';

function AnnounceButton({
  message,
  politeness,
}: {
  message: string;
  politeness?: 'polite' | 'assertive';
}) {
  const announce = useAnnounce();
  return (
    <button type="button" onClick={() => announce(message, politeness)}>
      Announce
    </button>
  );
}

function OptionalProbe() {
  const announce = useOptionalAnnounce();
  return <span>{announce === null ? 'none' : 'available'}</span>;
}

describe('LiveAnnouncer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders polite and assertive live regions and flushes debounced announcements', () => {
    render(
      <LiveAnnouncerProvider debounceMs={50}>
        <AnnounceButton message="Changes saved" />
      </LiveAnnouncerProvider>,
    );

    const polite = screen.getByRole('status');
    const assertive = screen.getByRole('alert');
    expect(polite).toHaveAttribute('aria-live', 'polite');
    expect(polite).toHaveAttribute('aria-atomic', 'true');
    expect(assertive).toHaveAttribute('aria-live', 'assertive');
    expect(assertive).toHaveAttribute('aria-atomic', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Announce' }));
    expect(polite).toHaveTextContent('');

    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(polite).toHaveTextContent('Changes saved');

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(polite).toHaveTextContent('');
  });

  it('routes assertive announcements to the alert live region', () => {
    render(
      <LiveAnnouncerProvider debounceMs={10}>
        <AnnounceButton message="Connection lost" politeness="assertive" />
      </LiveAnnouncerProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Announce' }));
    act(() => {
      vi.advanceTimersByTime(10);
    });

    expect(screen.getByRole('alert')).toHaveTextContent('Connection lost');
  });

  it('throws when useAnnounce is called outside LiveAnnouncerProvider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<AnnounceButton message="Hi" />)).toThrow(
      'useAnnounce must be used within a LiveAnnouncerProvider',
    );
    spy.mockRestore();
  });

  it('returns null from useOptionalAnnounce outside provider', () => {
    render(<OptionalProbe />);
    expect(screen.getByText('none')).toBeInTheDocument();
  });
});
