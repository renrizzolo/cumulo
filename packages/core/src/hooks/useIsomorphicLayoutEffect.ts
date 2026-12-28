'use client';

import { useEffect, useLayoutEffect } from 'react';

/**
 * Uses `useLayoutEffect` on the client and falls back to `useEffect` during SSR
 * to avoid React server-rendering warnings.
 */
export const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;
