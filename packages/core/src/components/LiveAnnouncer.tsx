'use client';

import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { VisuallyHidden } from './VisuallyHidden.js';

export type AnnouncePoliteness = 'polite' | 'assertive';

export interface LiveAnnouncerContextValue {
  /**
   * Announces a message via a centralized screen-reader live region.
   */
  announce: (message: string, politeness?: AnnouncePoliteness) => void;
}

const LiveAnnouncerContext = createContext<LiveAnnouncerContextValue | null>(null);

interface AnnouncerTimers {
  polite: ReturnType<typeof setTimeout> | null;
  assertive: ReturnType<typeof setTimeout> | null;
  politeClear: ReturnType<typeof setTimeout> | null;
  assertiveClear: ReturnType<typeof setTimeout> | null;
}

export interface LiveAnnouncerProviderProps {
  /**
   * Debounce delay (in milliseconds) before flushing queued announcements to the live region.
   * @default 50
   */
  debounceMs?: number;
  children?: React.ReactNode;
}

/**
 * Provides centralized polite and assertive `aria-live` regions outside inert containers.
 */
export function LiveAnnouncerProvider({
  debounceMs = 50,
  children,
}: LiveAnnouncerProviderProps): React.ReactElement {
  const [politeMessage, setPoliteMessage] = useState('');
  const [assertiveMessage, setAssertiveMessage] = useState('');
  const timersRef = useRef<AnnouncerTimers>({
    polite: null,
    assertive: null,
    politeClear: null,
    assertiveClear: null,
  });

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      if (timers.polite !== null) clearTimeout(timers.polite);
      if (timers.assertive !== null) clearTimeout(timers.assertive);
      if (timers.politeClear !== null) clearTimeout(timers.politeClear);
      if (timers.assertiveClear !== null) clearTimeout(timers.assertiveClear);
    };
  }, []);

  const announce = useCallback(
    (message: string, politeness: AnnouncePoliteness = 'polite'): void => {
      const trimmed = message.trim();
      if (!trimmed) return;

      const timers = timersRef.current;
      if (politeness === 'assertive') {
        if (timers.assertive !== null) clearTimeout(timers.assertive);
        if (timers.assertiveClear !== null) clearTimeout(timers.assertiveClear);
        setAssertiveMessage('');
        timers.assertive = setTimeout(() => {
          setAssertiveMessage(trimmed);
          timers.assertive = null;
          timers.assertiveClear = setTimeout(() => {
            setAssertiveMessage('');
            timers.assertiveClear = null;
          }, 5000);
        }, debounceMs);
      } else {
        if (timers.polite !== null) clearTimeout(timers.polite);
        if (timers.politeClear !== null) clearTimeout(timers.politeClear);
        setPoliteMessage('');
        timers.polite = setTimeout(() => {
          setPoliteMessage(trimmed);
          timers.polite = null;
          timers.politeClear = setTimeout(() => {
            setPoliteMessage('');
            timers.politeClear = null;
          }, 5000);
        }, debounceMs);
      }
    },
    [debounceMs],
  );

  const contextValue = useMemo((): LiveAnnouncerContextValue => ({ announce }), [announce]);

  return (
    <LiveAnnouncerContext value={contextValue}>
      {children}
      <VisuallyHidden>
        <output aria-live="polite" aria-atomic="true">
          {politeMessage}
        </output>
        <span role="alert" aria-live="assertive" aria-atomic="true">
          {assertiveMessage}
        </span>
      </VisuallyHidden>
    </LiveAnnouncerContext>
  );
}

LiveAnnouncerProvider.displayName = 'LiveAnnouncerProvider';

/**
 * Returns the `announce` function from the nearest `LiveAnnouncerProvider`.
 */
export function useAnnounce(): LiveAnnouncerContextValue['announce'] {
  const ctx = use(LiveAnnouncerContext);
  if (!ctx) {
    throw new Error('useAnnounce must be used within a LiveAnnouncerProvider');
  }
  return ctx.announce;
}

/**
 * Optional variant of `useAnnounce` that returns `null` outside a `LiveAnnouncerProvider`.
 */
export function useOptionalAnnounce(): LiveAnnouncerContextValue['announce'] | null {
  const ctx = use(LiveAnnouncerContext);
  return ctx?.announce ?? null;
}
