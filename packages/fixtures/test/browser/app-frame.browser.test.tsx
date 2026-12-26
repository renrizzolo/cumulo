import * as SidePanel from '@cumulo/core/components/SidePanel';
import React, { useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';

import '../../../core/src/theme.css';
import { AppFrameStickyFixture } from '../../src/shared/AppFrameFixture.js';

function SidePanelFocusFixture() {
  const [open, setOpen] = useState(false);
  const [focusKey, setFocusKey] = useState(0);

  return (
    <div>
      <button
        type="button"
        data-testid="inspect-btn"
        onClick={() => {
          setOpen(true);
          setFocusKey((n) => n + 1);
        }}
      >
        Inspect
      </button>
      <SidePanel.Root
        label="Details"
        open={open}
        onOpenChange={setOpen}
        focusOnOpen
        focusKey={focusKey}
      >
        <SidePanel.Header title="Issue" showClose />
        <SidePanel.Body>Body</SidePanel.Body>
      </SidePanel.Root>
    </div>
  );
}

describe('AppFrame Sticky Layout & PanelSplitter Browser Tests', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(async () => {
    await page.viewport(1280, 720);
    document.body.style.margin = '0';
    container = document.createElement('div');
    container.id = 'root';
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    root?.unmount();
    root = null;
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
    }
    document.documentElement.removeAttribute('dir');
    window.scrollTo(0, 0);
  });

  it('keeps Banner, TopNav, StickyHeader, Sidebar, SidePanel, and Aside pinned during document scroll (height="auto")', async () => {
    if (!root) throw new Error('Root not initialized');
    root.render(<AppFrameStickyFixture height="auto" />);

    await expect.element(page.getByTestId('sticky-header')).toBeVisible();

    const bannerEl = page.getByTestId('banner').element();
    const topNavEl = page.getByTestId('top-nav').element();
    const sidebarEl = page.getByTestId('sidebar').element();
    const stickyHeaderEl = page.getByTestId('sticky-header').element();
    const sidePanelEl = page.getByTestId('side-panel').element();
    const asidePanelEl = page.getByTestId('aside-panel').element();

    // Wait for ResizeObserver height coordination to settle
    await expect.poll(() => Math.round(topNavEl.getBoundingClientRect().top)).toBe(36);

    // Scroll document down by 500px
    window.scrollTo(0, 500);
    await expect.poll(() => window.scrollY).toBeGreaterThanOrEqual(450);

    // Banner stays pinned at 0; TopNav stays pinned at 36; Sidebar, StickyHeader, SidePanel stay pinned at 92 (36+56); Aside pins at 36 (below Banner)
    expect(Math.round(bannerEl.getBoundingClientRect().top)).toBe(0);
    expect(Math.round(topNavEl.getBoundingClientRect().top)).toBe(36);
    expect(Math.round(sidebarEl.getBoundingClientRect().top)).toBe(92);
    expect(Math.round(stickyHeaderEl.getBoundingClientRect().top)).toBe(92);
    expect(Math.round(sidePanelEl.getBoundingClientRect().top)).toBe(92);
    expect(Math.round(asidePanelEl.getBoundingClientRect().top)).toBe(36);

    const asideHeaderEl = page.getByTestId('aside-header').element();
    expect(Math.round(asideHeaderEl.getBoundingClientRect().height)).toBe(56);
    expect(Math.round(asideHeaderEl.getBoundingClientRect().bottom)).toBe(
      Math.round(topNavEl.getBoundingClientRect().bottom),
    );
  });

  it('keeps sticky slots pinned inside a contained frame (height="full")', async () => {
    if (!root) throw new Error('Root not initialized');
    root.render(<AppFrameStickyFixture height="full" />);

    await expect.element(page.getByTestId('app-frame')).toBeVisible();

    const frameEl = page.getByTestId('app-frame').element();
    const mainEl = page.getByTestId('main').element();
    const bannerEl = page.getByTestId('banner').element();
    const topNavEl = page.getByTestId('top-nav').element();
    const stickyHeaderEl = page.getByTestId('sticky-header').element();
    const sidebarEl = page.getByTestId('sidebar').element();

    const frameTop = Math.round(frameEl.getBoundingClientRect().top);

    // Scroll AppFrame.Main down 400px -> outer chrome stays stationary & StickyHeader pins at top of Main
    mainEl.scrollTop = 400;
    await expect.poll(() => mainEl.scrollTop).toBeGreaterThanOrEqual(350);

    expect(Math.round(bannerEl.getBoundingClientRect().top) - frameTop).toBe(0);
    expect(Math.round(topNavEl.getBoundingClientRect().top) - frameTop).toBe(36);
    expect(Math.round(stickyHeaderEl.getBoundingClientRect().top) - frameTop).toBe(92);
    expect(Math.round(sidebarEl.getBoundingClientRect().top) - frameTop).toBe(92);
  });

  it('updates rendered pixel width of Sidebar and SidePanel when resizing via PanelSplitter', async () => {
    if (!root) throw new Error('Root not initialized');
    root.render(<AppFrameStickyFixture height="auto" />);

    await expect.element(page.getByTestId('sidebar')).toBeVisible();

    const sidebarEl = page.getByTestId('sidebar').element();
    const sidePanelEl = page.getByTestId('side-panel').element();

    expect(Math.round(sidebarEl.getBoundingClientRect().width)).toBe(220);
    expect(Math.round(sidePanelEl.getBoundingClientRect().width)).toBe(260);

    // Keyboard resize Sidebar splitter (+16px)
    const sidebarSplitter = page.getByRole('separator', { name: 'Resize sidebar' }).element();
    if (!(sidebarSplitter instanceof HTMLElement)) {
      throw new Error('Expected sidebar splitter to be HTMLElement');
    }
    sidebarSplitter.focus();
    sidebarSplitter.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    );
    await expect.poll(() => Math.round(sidebarEl.getBoundingClientRect().width)).toBe(236);

    // Keyboard resize SidePanel splitter (ArrowLeft widens right-edge panel by +16px)
    const panelSplitter = page.getByRole('separator', { name: 'Resize inspector' }).element();
    if (!(panelSplitter instanceof HTMLElement)) {
      throw new Error('Expected inspector splitter to be HTMLElement');
    }
    panelSplitter.focus();
    panelSplitter.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    await expect.poll(() => Math.round(sidePanelEl.getBoundingClientRect().width)).toBe(276);
  });

  it('keeps overlay SidePanel and Sidebar pinned inside a scrolled contained frame without shifting Main width', async () => {
    if (!root) throw new Error('Root not initialized');
    root.render(<AppFrameStickyFixture height="full" panelType="overlay" sidebarType="overlay" />);

    await expect.element(page.getByTestId('app-frame')).toBeVisible();

    const frameEl = page.getByTestId('app-frame').element();
    const mainEl = page.getByTestId('main').element();
    const sidebarEl = page.getByTestId('sidebar').element();
    const sidePanelEl = page.getByTestId('side-panel').element();
    const asidePanelEl = page.getByTestId('aside-panel').element();

    const frameRect = frameEl.getBoundingClientRect();
    const asideWidth = Math.round(asidePanelEl.getBoundingClientRect().width);
    // Sidebar overlay reserves only its 56px collapsed rail spacer; SidePanel overlay reserves 0px; Aside push reserves 240px
    expect(Math.round(mainEl.getBoundingClientRect().width)).toBe(
      Math.round(frameRect.width) - 56 - asideWidth,
    );
    // Overlay SidePanel sits flush against inline Aside's leading edge without covering Aside
    expect(Math.round(sidePanelEl.getBoundingClientRect().right)).toBe(
      Math.round(asidePanelEl.getBoundingClientRect().left),
    );

    // Scroll AppFrame.Main down 400px -> overlay panels stay stationary in their grid tracks
    mainEl.scrollTop = 400;
    await expect.poll(() => mainEl.scrollTop).toBeGreaterThanOrEqual(350);

    const frameTop = Math.round(frameEl.getBoundingClientRect().top);
    expect(Math.round(sidebarEl.getBoundingClientRect().top) - frameTop).toBe(92);
    expect(Math.round(sidePanelEl.getBoundingClientRect().top) - frameTop).toBe(92);
  });

  it('aligns aside SidePanel.Header and layout="sidebar" Sidebar.Header height and bottom border with TopNav', async () => {
    if (!root) throw new Error('Root not initialized');
    root.render(<AppFrameStickyFixture height="auto" layout="sidebar" tallTopNav />);

    await expect.element(page.getByTestId('aside-header')).toBeVisible();

    const topNavEl = page.getByTestId('top-nav').element();
    const asideHeaderEl = page.getByTestId('aside-header').element();
    const sidebarHeaderEl = page.getByTestId('sidebar-header').element();

    // Wait for ResizeObserver to propagate custom 64px TopNav height
    await expect.poll(() => Math.round(asideHeaderEl.getBoundingClientRect().height)).toBe(64);

    const topNavRect = topNavEl.getBoundingClientRect();
    const asideHeaderRect = asideHeaderEl.getBoundingClientRect();
    const sidebarHeaderRect = sidebarHeaderEl.getBoundingClientRect();

    expect(Math.round(topNavRect.height)).toBe(64);
    expect(Math.round(asideHeaderRect.height)).toBe(64);
    expect(Math.round(sidebarHeaderRect.height)).toBe(64);
    expect(Math.round(asideHeaderRect.bottom)).toBe(Math.round(topNavRect.bottom));
    expect(Math.round(sidebarHeaderRect.bottom)).toBe(Math.round(topNavRect.bottom));
  });

  it('positions PanelSplitter hit areas on the scrollbar-free side of borders in LTR and RTL', async () => {
    if (!root) throw new Error('Root not initialized');
    root.render(<AppFrameStickyFixture height="full" />);

    await expect.element(page.getByTestId('sidebar')).toBeVisible();

    const sidebarEl = page.getByTestId('sidebar').element();
    const sidePanelEl = page.getByTestId('side-panel').element();
    const sidebarSplitter = page.getByRole('separator', { name: 'Resize sidebar' }).element();
    const panelSplitter = page.getByRole('separator', { name: 'Resize inspector' }).element();

    // LTR: Sidebar (edge="end") starts on the 1px right border and extends into Main's leading edge,
    // leaving Sidebar.Body's right-edge scrollbar unobstructed.
    const sidebarRect = sidebarEl.getBoundingClientRect();
    const sidebarSplitterRect = sidebarSplitter.getBoundingClientRect();
    expect(Math.round(sidebarSplitterRect.left)).toBe(Math.round(sidebarRect.right - 1));
    expect(sidebarSplitterRect.right).toBeGreaterThan(sidebarRect.right);

    const midY = Math.round(sidebarRect.top + sidebarRect.height / 2);
    expect(document.elementFromPoint(sidebarRect.right - 3, midY)).not.toBe(sidebarSplitter);
    expect(document.elementFromPoint(sidebarRect.right + 2, midY)).toBe(sidebarSplitter);

    // LTR: SidePanel (edge="start") starts on its 1px left border and extends inward into SidePanel's
    // leading edge, leaving AppFrame.Main's right-edge scrollbar unobstructed.
    const sidePanelRect = sidePanelEl.getBoundingClientRect();
    const panelSplitterRect = panelSplitter.getBoundingClientRect();
    expect(Math.round(panelSplitterRect.left)).toBe(Math.round(sidePanelRect.left));
    expect(panelSplitterRect.right).toBeGreaterThan(sidePanelRect.left);

    const panelMidY = Math.round(sidePanelRect.top + sidePanelRect.height / 2);
    expect(document.elementFromPoint(sidePanelRect.left - 3, panelMidY)).not.toBe(panelSplitter);
    expect(document.elementFromPoint(sidePanelRect.left + 2, panelMidY)).toBe(panelSplitter);

    // RTL: vertical scrollbars move to the left (inline-end) edge, and logical inset properties
    // mirror both splitters onto the scrollbar-free (inline-start) side of the following pane.
    document.documentElement.dir = 'rtl';
    await expect
      .poll(
        () =>
          Math.round(sidebarEl.getBoundingClientRect().left) >
          Math.round(sidePanelEl.getBoundingClientRect().right),
      )
      .toBe(true);

    const rtlSidebarRect = sidebarEl.getBoundingClientRect();
    const rtlSidebarMidY = Math.round(rtlSidebarRect.top + rtlSidebarRect.height / 2);
    expect(document.elementFromPoint(rtlSidebarRect.left + 3, rtlSidebarMidY)).not.toBe(
      sidebarSplitter,
    );
    expect(document.elementFromPoint(rtlSidebarRect.left - 2, rtlSidebarMidY)).toBe(
      sidebarSplitter,
    );

    const rtlSidePanelRect = sidePanelEl.getBoundingClientRect();
    const rtlPanelMidY = Math.round(rtlSidePanelRect.top + rtlSidePanelRect.height / 2);
    expect(document.elementFromPoint(rtlSidePanelRect.right + 3, rtlPanelMidY)).not.toBe(
      panelSplitter,
    );
    expect(document.elementFromPoint(rtlSidePanelRect.right - 2, rtlPanelMidY)).toBe(panelSplitter);
  });

  it('closes PanelSplitter tooltip cleanly on rapid hover-in and hover-out', async () => {
    if (!root) throw new Error('Root not initialized');
    root.render(<AppFrameStickyFixture height="auto" />);

    await expect.element(page.getByTestId('sidebar')).toBeVisible();

    const sidebarSplitter = page.getByRole('separator', { name: 'Resize sidebar' }).element();
    const tooltip = document.querySelector('[role="tooltip"]');
    if (!(tooltip instanceof HTMLElement)) {
      throw new Error('Expected splitter tooltip element to be rendered');
    }

    // Hover in, let showPopover() run, then immediately leave before async toggle event settles
    sidebarSplitter.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    await expect.poll(() => tooltip.matches(':popover-open')).toBe(true);

    sidebarSplitter.dispatchEvent(new PointerEvent('pointerout', { bubbles: true }));
    await expect.poll(() => tooltip.matches(':popover-open')).toBe(false);

    // Wait a couple of animation frames to ensure no stale async toggle event re-opens it
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(tooltip.getAttribute('data-state')).toBe('closed');
    expect(tooltip.matches(':popover-open')).toBe(false);
  });

  it('moves focus into a closed SidePanel when opened via trigger and restores focus on close', async () => {
    if (!root) throw new Error('Root not initialized');

    root.render(<SidePanelFocusFixture />);

    const inspectBtn = page.getByTestId('inspect-btn');
    await expect.element(inspectBtn).toBeVisible();

    await inspectBtn.click();

    const closeBtn = page.getByRole('button', { name: 'Close panel' });
    await expect.element(closeBtn).toHaveFocus();

    await closeBtn.click();
    await expect.element(inspectBtn).toHaveFocus();
  });
});
