import InvalidExpression from '../exceptions/invalid-expression.js';
import * as Ast from './ast.js';
import {
  buildArrayNode,
  buildBetweenNode,
  buildComparisonNode,
  buildContainsNode,
  buildEndsWithNode,
  buildFieldNode,
  buildInNode,
  buildIsNullNode,
  buildLiteralNode,
  buildLogicalNode,
  buildNotNode,
  buildStartsWithNode,
} from './node-builders.js';
import * as Grammar from './grammar.js';

const mapComparisonOperator: Record<
  Grammar.ComparisonOperator,
  Ast.NodeComparisonOperator
> = {
  $eq: '==',
  $ne: '!=',
  $gt: '>',
  $lt: '<',
  $gte: '>=',
  $lte: '<=',
};

const textMatchBuilders = {
  $contains: buildContainsNode,
  $startsWith: buildStartsWithNode,
  $endsWith: buildEndsWithNode,
};

const mapLogicalOperator: Record<
  Grammar.LogicalOperator,
  Ast.NodeLogicalOperator
> = {
  $and: '&&',
  $or: '||',
  $nor: '||',
};

const nodesWithBooleanReturn = new Set<string>([
  'LogicalNode',
  'ComparisonNode',
  'ContainsNode',
  'StartsWithNode',
  'EndsWithNode',
  'InNode',
  'NotNode',
  'FieldNode',
  'IsNullNode',
  'BetweenNode',
]);

const nodesValidInArrayNode = new Set<string>([
  'LiteralNode',
  'FieldNode',
  'ArrayNode',
]);

const literalTypesValids = new Set<string>(['string', 'number', 'boolean']);

export const fieldNameRegex =
  /^[a-zA-Z_][a-zA-Z0-9_]*(?:\.[a-zA-Z_][a-zA-Z0-9_]*)*$/;

export interface ParseOptions {
  maxRecursionGrammarDepth?: number;
}

const DEFAULT_MAX_GRAMMAR_DEPTH = 32;

export default function filterParser<
  T extends Grammar.DefaultExpressionType<T> = Grammar.DefaultExpressionType,
>(input: Grammar.Expression<NoInfer<T>>, parseOptions: ParseOptions = {}) {
  const { maxRecursionGrammarDepth } = parseOptions;

  function parse(
    input: Grammar.Expression<NoInfer<T>>,
    recursionDepth = 1,
  ): Ast.ExpressionNode {
    if (
      recursionDepth > (maxRecursionGrammarDepth ?? DEFAULT_MAX_GRAMMAR_DEPTH)
    ) {
      throw new InvalidExpression(
        'The expression exceded max recursion depth',
        recursionDepth,
      );
    }

    // Field expressions
    if (typeof input === 'string' && input.charAt(0) === '$') {
      const field: string = input.slice(1);
      validateFieldName(field);
      return buildFieldNode(field);
    }

    // Literal expressions
    if (input === null || literalTypesValids.has(typeof input)) {
      return buildLiteralNode(input as Grammar.LiteralExpression);
    }

    // Array Expression
    if (Array.isArray(input)) {
      const items = [];

      for (const item of input) {
        const expression = parse(item, recursionDepth + 1);
        if (!nodesValidInArrayNode.has(expression.kind)) {
          throw new InvalidExpression(
            'The Array expression requires a LiteralExpression, ArrayExpression, or FieldExpression',
            input,
          );
        }
        items.push(expression);
      }
      return buildArrayNode(items as Ast.ArrayNode['items']);
    }

    if (typeof input != 'object') {
      throw new InvalidExpression('Invalid input', input);
    }

    const keys = Object.keys(input);

    if (keys.length === 0)
      throw new InvalidExpression(
        'Object is not valid; it must contain at least one key',
        input,
      );

    const rootNodes: Ast.ExpressionNode[] = [];

    for (const key of keys) {
      // Logic operators

      if (key === '$and' || key === '$or' || key === '$nor') {
        const expressionsInput = (input as Grammar.LogicalExpression<T>)[key];

        if (!Array.isArray(expressionsInput))
          throw new InvalidExpression(
            `The Logic expression must be an array of expressions.`,
            input,
          );

        if (expressionsInput.length <= 1) {
          throw new InvalidExpression(
            'The Logic expression must contain at least two arguments.',
            input,
          );
        }

        const expressions: Ast.ExpressionNode[] = [];

        for (const expressionInput of expressionsInput) {
          const expression = parse(expressionInput, recursionDepth + 1);
          if (!nodesWithBooleanReturn.has(expression.kind)) {
            throw new InvalidExpression(
              'The LogicExpression requires valid expressions',
              input,
            );
          }
          expressions.push(expression);
        }

        const logicalNode: Ast.LogicalNode = buildLogicalNode(
          mapLogicalOperator[key],
          expressions,
        );
        rootNodes.push(
          key === '$nor' ? buildNotNode(logicalNode) : logicalNode,
        );
        continue;
      }

      // Not expression

      if (key === '$not') {
        const expressionInput = (input as Grammar.NotExpression<T>)['$not'];

        const expression = parse(expressionInput, recursionDepth + 1);

        if (!nodesWithBooleanReturn.has(expression.kind)) {
          throw new InvalidExpression(
            `The NOT expression requires a valid expression`,
            input,
          );
        }

        rootNodes.push(buildNotNode(expression as Ast.NotNode['expression']));
        continue;
      }

      validateFieldName(key);

      const operation = (input as T)[
        key
      ] as Grammar.RightSideOperand<Grammar.LiteralExpression>;

      const keysOperation = Object.keys(operation ?? {});

      if (keysOperation.length === 0) {
        throw new InvalidExpression(
          'The field requires at least an operand',
          input,
        );
      }

      for (const operator of keysOperation) {
        // Comparison operators
        if (
          typeof mapComparisonOperator[
            operator as Grammar.ComparisonOperator
          ] === 'string'
        ) {
          const expressionInput =
            operation[operator as Grammar.ComparisonOperator];

          if (expressionInput === undefined) {
            throw new InvalidExpression(
              'The value in Comparison expression is invalid',
              input,
            );
          }

          if (
            (operator === '$gt' ||
              operator === '$gte' ||
              operator === '$lt' ||
              operator === '$lte') &&
            typeof expressionInput !== 'number' &&
            typeof expressionInput !== 'string'
          ) {
            throw new InvalidExpression(
              'The Comparison expression with greater and less operators requires number or string values',
              input,
            );
          }
          rootNodes.push(
            buildComparisonNode(
              buildFieldNode(key),
              mapComparisonOperator[operator as Grammar.ComparisonOperator],
              parse(expressionInput, recursionDepth + 1),
            ),
          );
          continue;
        }

        if (
          operator === '$contains' ||
          operator === '$startsWith' ||
          operator === '$endsWith'
        ) {
          const text = operation[operator];
          if (typeof text !== 'string' || text.length === 0) {
            throw new InvalidExpression(
              `${operator} requires a non-empty string`,
              input,
            );
          }
          rootNodes.push(
            textMatchBuilders[operator](buildFieldNode(key), text),
          );
          continue;
        }

        // In expression
        if (operator === '$in' || operator === '$nin') {
          const arrayInput = operation[operator];

          if (!Array.isArray(arrayInput) || arrayInput.length === 0) {
            throw new InvalidExpression(
              'The Array expression in IN expression must contain at least one item',
              input,
            );
          }

          const arrayNode = parse(arrayInput, recursionDepth + 1);

          if (arrayNode.kind !== 'ArrayNode') {
            throw new InvalidExpression(
              'The IN expression must contain an array of literal or field expressions.',
              arrayNode,
            );
          }
          const inNode = buildInNode(buildFieldNode(key), arrayNode);

          rootNodes.push(operator === '$nin' ? buildNotNode(inNode) : inNode);
          continue;
        }

        // IsNull expression
        if (operator === '$isNull') {
          const isNullValue = operation[operator];

          if (typeof isNullValue !== 'boolean') {
            throw new InvalidExpression(
              'The IsNull expression must contain a boolean value',
              input,
            );
          }

          const field = buildFieldNode(key);

          rootNodes.push(buildIsNullNode(isNullValue, field));
          continue;
        }

        // Between expression
        if (operator === '$between') {
          const betweenValue = operation[operator];

          if (!Array.isArray(betweenValue) || betweenValue.length !== 2) {
            throw new InvalidExpression(
              'The between expression must contain a array with start and end values',
              input,
            );
          }

          const leftExpression = parse(betweenValue[0], recursionDepth + 1);
          const rightExpression = parse(betweenValue[1], recursionDepth + 1);

          if (
            (leftExpression.kind !== 'LiteralNode' &&
              leftExpression.kind !== 'FieldNode') ||
            (rightExpression.kind !== 'LiteralNode' &&
              rightExpression.kind !== 'FieldNode')
          ) {
            throw new InvalidExpression(
              'The left or right expression must be a LiteralExpression or FieldExpression',
            );
          }

          rootNodes.push(
            buildBetweenNode(
              buildFieldNode(key),
              leftExpression,
              rightExpression,
            ),
          );
          continue;
        }
        throw new InvalidExpression('The input expression is invalid', input);
      }
    }

    return rootNodes.length === 1
      ? rootNodes[0]
      : buildLogicalNode('&&', rootNodes);
  }

  return parse(input);
}

function validateFieldName(field: string) {
  if (!fieldNameRegex.test(field)) {
    throw new InvalidExpression(`The field name provided is invalid`, field);
  }
}
