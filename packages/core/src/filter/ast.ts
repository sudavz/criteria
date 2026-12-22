import { AstVisitor } from './ast-visitor.js';

export type LiteralValue = number | string | boolean | null;

export type NodeLogicalOperator = '&&' | '||';

export type NodeComparisonOperator = '==' | '!=' | '>' | '<' | '>=' | '<=';

export interface Node {
  kind: string;
  accept: <K = void>(astVisitor: AstVisitor<K>) => K;
}

export interface LiteralNode extends Node {
  kind: 'LiteralNode';
  value: LiteralValue;
}

export interface NotNode extends Node {
  kind: 'NotNode';
  expression:
    | LogicalNode
    | ComparisonNode
    | ContainsNode
    | StartsWithNode
    | EndsWithNode
    | FieldNode
    | InNode
    | NotNode
    | IsNullNode
    | BetweenNode;
}

export interface ComparisonNode extends Node {
  kind: 'ComparisonNode';
  left: ExpressionNode;
  operator: NodeComparisonOperator;
  right: ExpressionNode;
}

export interface ContainsNode extends Node {
  kind: 'ContainsNode';
  field: FieldNode;
  text: string;
}

export interface StartsWithNode extends Node {
  kind: 'StartsWithNode';
  field: FieldNode;
  text: string;
}

export interface EndsWithNode extends Node {
  kind: 'EndsWithNode';
  field: FieldNode;
  text: string;
}

export interface FieldNode extends Node {
  kind: 'FieldNode';
  value: string;
}

export interface ArrayNode extends Node {
  kind: 'ArrayNode';
  items: readonly (LiteralNode | FieldNode | ArrayNode)[];
}

export interface InNode extends Node {
  kind: 'InNode';
  value: FieldNode | LiteralNode;
  arrayExpression: ArrayNode;
}

export interface LogicalNode extends Node {
  kind: 'LogicalNode';
  expressions: readonly ExpressionNode[];
  operator: NodeLogicalOperator;
}

export interface IsNullNode extends Node {
  kind: 'IsNullNode';
  isNull: boolean;
  value: FieldNode;
}

export interface BetweenNode extends Node {
  kind: 'BetweenNode';
  value: FieldNode;
  start: FieldNode | LiteralNode;
  end: FieldNode | LiteralNode;
}

export type ExpressionNode =
  | LiteralNode
  | FieldNode
  | LogicalNode
  | ComparisonNode
  | ContainsNode
  | StartsWithNode
  | EndsWithNode
  | InNode
  | NotNode
  | ArrayNode
  | IsNullNode
  | BetweenNode;
