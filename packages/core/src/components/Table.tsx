import { recipe, cx, type RecipeVariants, style, createThemeContract } from '@cumulo/css';
import React from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { focusRing } from '../intents.js';

export const tableContract = createThemeContract(
  {
    bg: null,
  },
  'table',
);

const tableWrapperRecipe = recipe(
  {
    layer: 'components',
    extend: [focusRing],
    base: {
      width: '100%',
      maxWidth: '100%',
      minWidth: 0,
      overflowX: 'auto',
    },
    variants: {
      variant: {
        default: {},
        bordered: {
          borderRadius: `min(${vars.radius.control}, ${vars.spacing.md})`,
          borderWidth: 1,
          borderStyle: 'solid',
          borderColor: vars.surface.border,
        },
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
  'table-wrapper',
);

const tableRecipe = recipe(
  {
    layer: 'components',
    base: {
      width: '100%',
      borderCollapse: 'separate',
      textAlign: 'start',
      fontSize: vars.font.size.sm,
      fontFamily: vars.font.sans,
      color: vars.surface.fg,
      borderSpacing: 0,
      selectors: {
        '& code': {
          overflowWrap: 'normal',
          wordBreak: 'normal',
        },
      },
    },
    variants: {
      variant: {
        default: {},
        bordered: {
          ...tableContract.$set({
            bg: vars.surface.bg.x1,
          }),
          selectors: {
            '& tbody tr:last-child td': {
              borderBottom: 'none',
            },
            '& > tr:last-child td': {
              borderBottom: 'none',
            },
          },
        },
      },
      interactive: {
        true: {
          selectors: {
            '& tbody tr, & > tr': {
              transition: `background-color ${vars.duration.fast} ${vars.ease.default}`,
            },
            '& tbody tr:hover, & > tr:hover': {
              backgroundColor: vars.surface.bg.x1,
            },
          },
        },
        false: {},
      },
    },
    defaultVariants: {
      variant: 'default',
      interactive: false,
    },
  },
  'table',
);

const tableHeadCellStyle = style(
  {
    padding: `${vars.spacing.sm} ${vars.spacing.md}`,
    fontWeight: vars.font.weight.semibold,
    color: vars.surface.fg,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: vars.surface.border,
    backgroundColor: tableContract.bg,
    textAlign: 'start',
    whiteSpace: 'nowrap',
    '@media': {
      [`(max-width: ${vars.breakpoint.sm})`]: {
        padding: `${vars.spacing.xs} ${vars.spacing.sm}`,
      },
    },
  },
  { prefix: 'table-th', layer: 'components' },
);

const tableCellStyle = style(
  {
    padding: `${vars.spacing.sm} ${vars.spacing.md}`,
    color: vars.surface.fg,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: vars.surface.border,
    verticalAlign: 'top',
    '@media': {
      [`(max-width: ${vars.breakpoint.sm})`]: {
        padding: `${vars.spacing.xs} ${vars.spacing.sm}`,
      },
    },
  },
  { prefix: 'table-td', layer: 'components' },
);

type TableVariants = RecipeVariants<typeof tableRecipe>;
type TableRowVariants = Record<string, never>;

function cleanTableChildren(children: React.ReactNode): React.ReactNode {
  return React.Children.toArray(children).filter(
    (child) => typeof child !== 'string' || child.trim() !== '',
  );
}

interface TableProps extends ElementProps<HTMLTableElement> {
  /**
   * Table border style.
   * @default 'default'
   */
  variant?: TableVariants['variant'];
  /**
   * Enables subtle row hover highlighting.
   * @default false
   */
  interactive?: TableVariants['interactive'];
  /**
   * Accessible label for the scrollable table wrapper region.
   * @default 'Scrollable table'
   */
  wrapperLabel?: string;
  /** Table sections (`Table.Header`, `Table.Body`, `Table.Footer`, `Table.Caption`). */
  children?: React.ReactNode;
}

function TableRoot({
  variant = 'default',
  interactive = false,
  wrapperLabel = 'Scrollable table',
  className,
  children,
  ref,
  ...props
}: TableProps): React.JSX.Element {
  const wrapperClasses = tableWrapperRecipe({ variant });
  const classes = tableRecipe({ variant, interactive });

  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <section aria-label={wrapperLabel} tabIndex={0} className={wrapperClasses}>
      <table ref={ref} className={cx(classes, className)} {...props}>
        {children}
      </table>
    </section>
  );
}

function TableHeader({
  className,
  children,
  ref,
  ...props
}: ElementProps<HTMLTableSectionElement>): React.JSX.Element {
  return (
    <thead ref={ref} className={className} {...props}>
      {cleanTableChildren(children)}
    </thead>
  );
}

function TableBody({
  className,
  children,
  ref,
  ...props
}: ElementProps<HTMLTableSectionElement>): React.JSX.Element {
  return (
    <tbody ref={ref} className={className} {...props}>
      {cleanTableChildren(children)}
    </tbody>
  );
}

function TableFooter({
  className,
  children,
  ref,
  ...props
}: ElementProps<HTMLTableSectionElement>): React.JSX.Element {
  return (
    <tfoot ref={ref} className={className} {...props}>
      {cleanTableChildren(children)}
    </tfoot>
  );
}

type TableRowProps = ElementProps<HTMLTableRowElement>;

function TableRow({ className, children, ref, ...props }: TableRowProps): React.JSX.Element {
  return (
    <tr ref={ref} className={className} {...props}>
      {cleanTableChildren(children)}
    </tr>
  );
}

interface TableHeadProps extends ElementProps<HTMLTableCellElement> {
  /**
   * Cell association scope (`'col'`, `'row'`, `'colgroup'`, `'rowgroup'`).
   * @default 'col'
   */
  scope?: 'col' | 'row' | 'colgroup' | 'rowgroup';
  /**
   * Sort direction exposed via `aria-sort` for sortable column headers.
   */
  sortDirection?: 'ascending' | 'descending' | 'none';
}

function TableHead({
  scope = 'col',
  sortDirection,
  className,
  children,
  ref,
  ...props
}: TableHeadProps): React.JSX.Element {
  return (
    <th
      ref={ref}
      scope={scope}
      aria-sort={sortDirection ?? props['aria-sort']}
      className={cx(tableHeadCellStyle, className)}
      {...props}
    >
      {children}
    </th>
  );
}

function TableCell({
  className,
  children,
  ref,
  ...props
}: ElementProps<HTMLTableCellElement>): React.JSX.Element {
  return (
    <td ref={ref} className={cx(tableCellStyle, className)} {...props}>
      {children}
    </td>
  );
}

function TableCaption({
  className,
  children,
  ref,
  ...props
}: ElementProps<HTMLTableCaptionElement>): React.JSX.Element {
  return (
    <caption ref={ref} className={className} {...props}>
      {children}
    </caption>
  );
}

TableRoot.displayName = 'Table.Root';
TableHeader.displayName = 'Table.Header';
TableBody.displayName = 'Table.Body';
TableFooter.displayName = 'Table.Footer';
TableRow.displayName = 'Table.Row';
TableHead.displayName = 'Table.Head';
TableCell.displayName = 'Table.Cell';
TableCaption.displayName = 'Table.Caption';

type TableHeaderProps = ElementProps<HTMLTableSectionElement>;
type TableBodyProps = ElementProps<HTMLTableSectionElement>;
type TableFooterProps = ElementProps<HTMLTableSectionElement>;
type TableCellProps = ElementProps<HTMLTableCellElement>;
type TableCaptionProps = ElementProps<HTMLTableCaptionElement>;

export {
  TableRoot as Root,
  TableHeader as Header,
  TableBody as Body,
  TableFooter as Footer,
  TableRow as Row,
  TableHead as Head,
  TableCell as Cell,
  TableCaption as Caption,
};

export type {
  TableProps as RootProps,
  TableHeaderProps as HeaderProps,
  TableBodyProps as BodyProps,
  TableFooterProps as FooterProps,
  TableRowProps as RowProps,
  TableHeadProps as HeadProps,
  TableCellProps as CellProps,
  TableCaptionProps as CaptionProps,
  TableVariants as RootVariants,
  TableRowVariants as RowVariants,
};
