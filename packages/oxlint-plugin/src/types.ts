export interface AstNode {
  readonly type: string;
  readonly range: [number, number];
  readonly parent?: AstNode | null;
}

export interface DiagnosticReport {
  node: AstNode;
  messageId: string;
  data?: Record<string, string | number>;
}

export interface RuleContext {
  readonly id: string;
  readonly filename: string;
  readonly cwd: string;
  readonly options: ReadonlyArray<unknown>;
  report(diagnostic: DiagnosticReport): void;
}

export interface RuleMeta {
  type: 'problem' | 'suggestion' | 'layout';
  docs: {
    description: string;
    recommended?: boolean;
    url?: string;
  };
  messages: Record<string, string>;
  schema?: ReadonlyArray<Record<string, unknown>>;
}

export type RuleVisitor = Record<string, ((node: AstNode) => void) | undefined>;

export interface CumuloLintRule {
  meta: RuleMeta;
  create(context: RuleContext): RuleVisitor;
}

export interface CumuloOxlintPlugin {
  meta: {
    name: string;
    version: string;
  };
  rules: Record<string, CumuloLintRule>;
}
