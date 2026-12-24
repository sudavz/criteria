import * as Ast from './ast.js';
import { AstVisitor } from './ast-visitor.js';

export function buildLiteralNode(value: Ast.LiteralValue): Ast.LiteralNode {
  const obj: Ast.LiteralNode = {
    kind: 'LiteralNode',
    value,
    accept: <T>(astVisitor: AstVisitor<T>) => astVisitor.visitLiteralNode(obj),
  };
  return Object.freeze(obj);
}

export function buildComparisonNode(
  left: Ast.ExpressionNode,
  operator: Ast.NodeComparisonOperator,
  right: Ast.ExpressionNode,
): Ast.ComparisonNode {
  const obj: Ast.ComparisonNode = {
    kind: 'ComparisonNode',
    left,
    operator,
    right,
    accept: <T>(astVisitor: AstVisitor<T>) =>
      astVisitor.visitComparisonNode(obj),
  };
  return Object.freeze(obj);
}

export function buildContainsNode(
  field: Ast.FieldNode,
  text: string,
): Ast.ContainsNode {
  const obj: Ast.ContainsNode = {
    kind: 'ContainsNode',
    field,
    text,
    accept: <T>(astVisitor: AstVisitor<T>) => astVisitor.visitContainsNode(obj),
  };
  return Object.freeze(obj);
}

export function buildStartsWithNode(
  field: Ast.FieldNode,
  text: string,
): Ast.StartsWithNode {
  const obj: Ast.StartsWithNode = {
    kind: 'StartsWithNode',
    field,
    text,
    accept: <T>(astVisitor: AstVisitor<T>) =>
      astVisitor.visitStartsWithNode(obj),
  };
  return Object.freeze(obj);
}

export function buildEndsWithNode(
  field: Ast.FieldNode,
  text: string,
): Ast.EndsWithNode {
  const obj: Ast.EndsWithNode = {
    kind: 'EndsWithNode',
    field,
    text,
    accept: <T>(astVisitor: AstVisitor<T>) => astVisitor.visitEndsWithNode(obj),
  };
  return Object.freeze(obj);
}

export function buildLogicalNode(
  operator: Ast.NodeLogicalOperator,
  expressions: Ast.LogicalNode['expressions'],
): Ast.LogicalNode {
  const obj: Ast.LogicalNode = {
    kind: 'LogicalNode',
    operator,
    expressions: Object.freeze(expressions),
    accept: <T>(astVisitor: AstVisitor<T>) => astVisitor.visitLogicalNode(obj),
  };
  return Object.freeze(obj);
}

export function buildNotNode(
  expression: Ast.NotNode['expression'],
): Ast.NotNode {
  const obj: Ast.NotNode = {
    kind: 'NotNode',
    expression,
    accept: <T>(astVisitor: AstVisitor<T>) => astVisitor.visitNotNode(obj),
  };
  return Object.freeze(obj);
}

export function buildArrayNode(items: Ast.ArrayNode['items']): Ast.ArrayNode {
  const obj: Ast.ArrayNode = {
    kind: 'ArrayNode',
    items: Object.freeze(items),
    accept: <T>(astVisitor: AstVisitor<T>) => astVisitor.visitArrayNode(obj),
  };
  return Object.freeze(obj);
}

export function buildInNode(
  value: Ast.InNode['value'],
  arrayExpression: Ast.ArrayNode,
): Ast.InNode {
  const obj: Ast.InNode = {
    kind: 'InNode',
    arrayExpression,
    value,
    accept: <T>(astVisitor: AstVisitor<T>) => astVisitor.visitInNode(obj),
  };
  return Object.freeze(obj);
}

export function buildFieldNode(value: string): Ast.FieldNode {
  const obj: Ast.FieldNode = {
    kind: 'FieldNode',
    value,
    accept: <T>(astVisitor: AstVisitor<T>) => astVisitor.visitFieldNode(obj),
  };
  return Object.freeze(obj);
}

export function buildIsNullNode(
  isNull: boolean,
  value: Ast.IsNullNode['value'],
): Ast.IsNullNode {
  const obj: Ast.IsNullNode = {
    kind: 'IsNullNode',
    isNull,
    value,
    accept: <T>(astVisitor: AstVisitor<T>) => astVisitor.visitIsNullNode(obj),
  };
  return Object.freeze(obj);
}

export function buildBetweenNode(
  value: Ast.BetweenNode['value'],
  start: Ast.BetweenNode['start'],
  end: Ast.BetweenNode['end'],
): Ast.BetweenNode {
  const obj: Ast.BetweenNode = {
    kind: 'BetweenNode',
    value,
    end,
    start,
    accept: <T>(astVisitor: AstVisitor<T>) => astVisitor.visitBetweenNode(obj),
  };
  return Object.freeze(obj);
}
