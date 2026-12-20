import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render as renderDom, screen } from '@testing-library/react';
import React, { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useRender, type RenderProp, type UseRenderOptions } from './useRender.js';

afterEach(() => {
  cleanup();
});

interface DemoTriggerProps {
  id?: string;
  className?: string;
  style?: React.CSSProperties;
  ref?: React.RefCallback<HTMLElement>;
  onClick?: React.MouseEventHandler<HTMLElement>;
  'data-active'?: string;
  'aria-describedby'?: string;
  'aria-expanded'?: boolean;
  children?: React.ReactNode;
}

function DemoTrigger({
  open = false,
  render,
  onBaseClick,
  onRef,
  describedBy,
  expanded,
  merge,
  children,
}: {
  open?: boolean;
  render?: RenderProp<DemoTriggerProps>;
  onBaseClick?: React.MouseEventHandler<HTMLElement>;
  onRef?: (node: HTMLElement | null) => void;
  describedBy?: string;
  expanded?: boolean;
  merge?: Pick<UseRenderOptions<DemoTriggerProps>, 'eventHandlerOrder' | 'baseWins'>;
  children?: React.ReactNode;
}): React.JSX.Element {
  const element = useRender({
    render,
    props: {
      id: 'demo-trigger',
      className: 'base-class',
      style: { color: 'red', padding: '4px' },
      ref: onRef,
      onClick: onBaseClick,
      'data-active': open ? 'true' : 'false',
      'aria-describedby': describedBy,
      'aria-expanded': expanded,
      children,
    },
    ...merge,
    defaultRender: (props) => <button type="button" {...props} />,
  });

  return element;
}

describe('useRender', () => {
  it('uses defaultRender when render prop is omitted', () => {
    renderDom(<DemoTrigger>Default</DemoTrigger>);

    const button = screen.getByRole('button', { name: 'Default' });
    expect(button).toHaveAttribute('id', 'demo-trigger');
    expect(button).toHaveAttribute('data-active', 'false');
  });

  it('calls render function with merged props', () => {
    renderDom(
      <DemoTrigger
        open
        render={(props) => (
          <a {...props} href="https://example.com">
            {props.children}
          </a>
        )}
      >
        Anchor
      </DemoTrigger>,
    );

    const link = screen.getByRole('link', { name: 'Anchor' });
    expect(link).toHaveAttribute('href', 'https://example.com');
    expect(link).toHaveAttribute('id', 'demo-trigger');
    expect(link).toHaveAttribute('data-active', 'true');
  });

  it('clones a React element and merges refs, styles, and event handlers', () => {
    const order: string[] = [];
    let capturedBaseNode: HTMLElement | null = null;
    const anchorRef = createRef<HTMLAnchorElement>();

    renderDom(
      <DemoTrigger
        onBaseClick={() => order.push('base')}
        onRef={(node) => {
          capturedBaseNode = node;
        }}
        render={
          <a
            ref={anchorRef}
            href="https://example.com"
            aria-label="Merged"
            style={{ color: 'blue', margin: '8px' }}
            onClick={(event) => {
              event.preventDefault();
              order.push('element');
            }}
          />
        }
      >
        Merged
      </DemoTrigger>,
    );

    const link = screen.getByRole('link', { name: 'Merged' });
    expect(link).toHaveAttribute('href', 'https://example.com');
    expect(link.style.color).toBe('blue');
    expect(link.style.padding).toBe('4px');
    expect(link.style.margin).toBe('8px');
    expect(capturedBaseNode).toBe(link);
    expect(anchorRef.current).toBe(link);

    fireEvent.click(link);
    expect(order).toEqual(['element', 'base']);
  });

  it('preserves element children over base children when element specifies its own', () => {
    const handleClick = vi.fn();
    renderDom(
      <DemoTrigger
        onBaseClick={handleClick}
        render={<a href="https://example.com">Custom child</a>}
      >
        Ignored child
      </DemoTrigger>,
    );

    expect(screen.getByRole('link', { name: 'Custom child' })).toBeInTheDocument();
  });

  it('renders an intrinsic element when render is a tag string', () => {
    const handleClick = vi.fn();
    renderDom(
      <DemoTrigger render="span" onBaseClick={handleClick}>
        Inline trigger
      </DemoTrigger>,
    );

    const span = screen.getByText('Inline trigger');
    expect(span.tagName).toBe('SPAN');
    expect(span).toHaveAttribute('id', 'demo-trigger');
    expect(span).toHaveAttribute('data-active', 'false');

    fireEvent.click(span);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('falls back to base children when render element only has empty/null children (e.g. RSC-rendered Button)', () => {
    renderDom(
      <DemoTrigger render={<button type="button">{[null, undefined, false]}</button>}>
        Fallback label
      </DemoTrigger>,
    );

    expect(screen.getByRole('button', { name: 'Fallback label' })).toBeInTheDocument();
  });

  it('concatenates and deduplicates aria-describedby IDs', () => {
    renderDom(
      <DemoTrigger
        describedBy="tooltip-1 shared"
        render={<button type="button" aria-describedby="shared hint-2" aria-label="Described" />}
      >
        Described
      </DemoTrigger>,
    );

    expect(screen.getByRole('button', { name: 'Described' })).toHaveAttribute(
      'aria-describedby',
      'tooltip-1 shared hint-2',
    );
  });

  it('skips the element handler in base-first order when the base handler prevents default', () => {
    const elementClick = vi.fn();
    const baseClick = vi.fn((event: React.MouseEvent<HTMLElement>) => {
      event.preventDefault();
    });

    renderDom(
      <DemoTrigger
        onBaseClick={baseClick}
        merge={{ eventHandlerOrder: 'base-first' }}
        render={
          <button type="button" onClick={elementClick}>
            Guarded
          </button>
        }
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Guarded' }));
    expect(baseClick).toHaveBeenCalledTimes(1);
    expect(elementClick).not.toHaveBeenCalled();
  });

  it('keeps a stable merged ref across re-renders (no detach/reattach)', () => {
    const calls: Array<HTMLElement | null> = [];
    const onRef = (node: HTMLElement | null): void => {
      calls.push(node);
    };
    const elementRef = createRef<HTMLAnchorElement>();
    const element = <a ref={elementRef} href="https://example.com" aria-label="Link" />;

    const { rerender } = renderDom(
      <DemoTrigger onRef={onRef} render={element}>
        Link
      </DemoTrigger>,
    );
    rerender(
      <DemoTrigger onRef={onRef} render={element}>
        Link again
      </DemoTrigger>,
    );

    expect(calls).toHaveLength(1);
    expect(calls[0]).toBe(screen.getByRole('link'));
  });

  it('lets baseWins keys keep the component value over the render element', () => {
    renderDom(
      <DemoTrigger
        expanded
        merge={{ baseWins: ['aria-expanded'] }}
        render={<button type="button" aria-expanded={false} id="el-id" aria-label="Wins" />}
      >
        Wins
      </DemoTrigger>,
    );

    const button = screen.getByRole('button', { name: 'Wins' });
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(button).toHaveAttribute('id', 'el-id');
  });

  it('treats an empty-string child as not renderable', () => {
    renderDom(
      <DemoTrigger render={<button type="button">{''}</button>}>Fallback label</DemoTrigger>,
    );

    expect(screen.getByRole('button', { name: 'Fallback label' })).toBeInTheDocument();
  });
});
