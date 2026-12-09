import { recipe, cx, type RecipeVariants, style, createThemeContract } from '@cumulo/css';
import React from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';

export const tableContract = createThemeContract(
  {
    bg: null,
  },
  'table',
);

const tableWrapperRecipe = recipe(
  {
    layer: 'components',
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
      textAlign: 'left',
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
    textAlign: 'left',
    whiteSpace: 'nowrap',
    '@media': {
      '(max-width: 640px)': {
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
      '(max-width: 640px)': {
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
   * Table border style (`default` or `bordered`).
   * @default 'default'
   */
  variant?: TableVariants['variant'];
  /**
   * Enables subtle row hover highlighting.
   * @default false
   */
  interactive?: TableVariants['interactive'];
  /** Table sections (`Table.Header`, `Table.Body`, `Table.Footer`, `Table.Caption`). */
  children?: React.ReactNode;
}

function TableRoot({
  variant = 'default',
  interactive = false,
  className,
  children,
  ref,
  ...props
}: TableProps): React.JSX.Element {
  const wrapperClasses = tableWrapperRecipe({ variant });
  const classes = tableRecipe({ variant, interactive });

  return (
    <div className={wrapperClasses}>
      <table ref={ref} className={cx(classes, className)} {...props}>
        {children}
      </table>
    </div>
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

type TableRowProps = ElementProps<HTMLTableRowElement>;

function TableRow({ className, children, ref, ...props }: TableRowProps): React.JSX.Element {
  return (
    <tr ref={ref} className={className} {...props}>
      {cleanTableChildren(children)}
    </tr>
  );
}

function TableHead({
  className,
  children,
  ref,
  ...props
}: ElementProps<HTMLTableCellElement>): React.JSX.Element {
  return (
    <th ref={ref} className={cx(tableHeadCellStyle, className)} {...props}>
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
TableRow.displayName = 'Table.Row';
TableHead.displayName = 'Table.Head';
TableCell.displayName = 'Table.Cell';
TableCaption.displayName = 'Table.Caption';

type TableHeaderProps = ElementProps<HTMLTableSectionElement>;
type TableBodyProps = ElementProps<HTMLTableSectionElement>;
type TableHeadProps = ElementProps<HTMLTableCellElement>;
type TableCellProps = ElementProps<HTMLTableCellElement>;
type TableCaptionProps = ElementProps<HTMLTableCaptionElement>;

export {
  TableRoot as Root,
  TableHeader as Header,
  TableBody as Body,
  TableRow as Row,
  TableHead as Head,
  TableCell as Cell,
  TableCaption as Caption,
};

export type {
  TableProps as RootProps,
  TableHeaderProps as HeaderProps,
  TableBodyProps as BodyProps,
  TableRowProps as RowProps,
  TableHeadProps as HeadProps,
  TableCellProps as CellProps,
  TableCaptionProps as CaptionProps,
  TableVariants as RootVariants,
  TableRowVariants as RowVariants,
};
