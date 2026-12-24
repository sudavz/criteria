import { Ast, NodeBuilders } from '@criteria-ts/core/internal';
import { describe, expect, it, vi } from 'vitest';
import { PostgresSQLAstVisitor } from '../src/postgres-sql-ast-visitor';

const {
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
} = NodeBuilders;

describe('PostgresSQLAstVisitor', () => {
  describe('literal and field nodes', () => {
    it.for(['hello', 42, 0, true, false, null])(
      'should parameterize literal %s and push it to valuesParams',
      (value) => {
        const valuesParams: unknown[] = [];
        const visitor = new PostgresSQLAstVisitor(valuesParams);

        const sql = buildLiteralNode(value).accept(visitor);

        expect(sql).toBe('$1');
        expect(valuesParams).toStrictEqual([value]);
      },
    );

    it('should return raw field name when resolveField is not provided', () => {
      const visitor = new PostgresSQLAstVisitor();

      const sql = buildFieldNode('username').accept(visitor);

      expect(sql).toBe('username');
    });

    it('should delegate field formatting to resolveField when provided', () => {
      const resolveField = vi.fn((field: string) => `u."${field}"`);
      const visitor = new PostgresSQLAstVisitor([], resolveField);

      const sql = buildFieldNode('username').accept(visitor);

      expect(sql).toBe('u."username"');
      expect(resolveField).toHaveBeenCalledOnce();
      expect(resolveField).toHaveBeenCalledWith('username');
    });
  });

  describe('comparison nodes', () => {
    it.for([
      { operator: '==' as Ast.NodeComparisonOperator, sqlOperator: '=' },
      { operator: '!=' as Ast.NodeComparisonOperator, sqlOperator: '!=' },
      { operator: '>' as Ast.NodeComparisonOperator, sqlOperator: '>' },
      { operator: '<' as Ast.NodeComparisonOperator, sqlOperator: '<' },
      { operator: '>=' as Ast.NodeComparisonOperator, sqlOperator: '>=' },
      { operator: '<=' as Ast.NodeComparisonOperator, sqlOperator: '<=' },
    ])(
      'should translate $operator comparison to $sqlOperator',
      ({ operator, sqlOperator }) => {
        const valuesParams: unknown[] = [];
        const visitor = new PostgresSQLAstVisitor(valuesParams);
        const node = buildComparisonNode(
          buildFieldNode('age'),
          operator,
          buildLiteralNode(18),
        );

        const sql = node.accept(visitor);

        expect(sql).toBe(`age ${sqlOperator} $1`);
        expect(valuesParams).toStrictEqual([18]);
      },
    );

    it('should compare two field nodes without adding parameters', () => {
      const valuesParams: unknown[] = [];
      const visitor = new PostgresSQLAstVisitor(
        valuesParams,
        (field) => `"${field}"`,
      );
      const node = buildComparisonNode(
        buildFieldNode('lapTime'),
        '<',
        buildFieldNode('personalBest'),
      );

      const sql = node.accept(visitor);

      expect(sql).toBe('"lapTime" < "personalBest"');
      expect(valuesParams).toStrictEqual([]);
    });

    it('should wrap a comparison when an operand requires grouping', () => {
      const valuesParams: unknown[] = [];
      const visitor = new PostgresSQLAstVisitor(valuesParams);
      const node = buildComparisonNode(
        buildLogicalNode('&&', [
          buildComparisonNode(buildFieldNode('a'), '==', buildLiteralNode(1)),
          buildComparisonNode(buildFieldNode('b'), '==', buildLiteralNode(2)),
        ]),
        '==',
        buildLiteralNode(true),
      );

      const sql = node.accept(visitor);

      expect(sql).toBe('(a = $1 AND b = $2 = $3)');
      expect(valuesParams).toStrictEqual([1, 2, true]);
    });
  });

  describe('text match nodes', () => {
    it.for([
      { build: buildContainsNode, pattern: '%A!_!%!!%' },
      { build: buildStartsWithNode, pattern: 'A!_!%!!%' },
      { build: buildEndsWithNode, pattern: '%A!_!%!!' },
    ] as const)(
      'escapes literal wildcards and the escape character in $pattern',
      ({ build, pattern }) => {
        const values: unknown[] = [123];
        const visitor = new PostgresSQLAstVisitor(values);
        const node = build(buildFieldNode('name'), 'A_%!');

        expect(node.accept(visitor)).toBe(`name COLLATE "C" LIKE $2 ESCAPE '!'`);
        expect(values).toEqual([123, pattern]);
      },
    );
  });

  describe('array and in nodes', () => {
    it('should translate ArrayNode with literals and field references', () => {
      const valuesParams: unknown[] = [];
      const visitor = new PostgresSQLAstVisitor(valuesParams);
      const node = buildArrayNode([
        buildLiteralNode('active'),
        buildFieldNode('fallbackStatus'),
        buildLiteralNode('pending'),
      ]);

      const sql = node.accept(visitor);

      expect(sql).toBe('($1, fallbackStatus, $2)');
      expect(valuesParams).toStrictEqual(['active', 'pending']);
    });

    it('should translate InNode to SQL IN clause', () => {
      const valuesParams: unknown[] = [];
      const visitor = new PostgresSQLAstVisitor(
        valuesParams,
        (field) => `"${field}"`,
      );
      const node = buildInNode(
        buildFieldNode('role'),
        buildArrayNode([buildLiteralNode('admin'), buildLiteralNode('editor')]),
      );

      const sql = node.accept(visitor);

      expect(sql).toBe('"role" IN ($1, $2)');
      expect(valuesParams).toStrictEqual(['admin', 'editor']);
    });
  });

  describe('isNull, between, and not nodes', () => {
    it.for([
      { isNull: true, expected: '"deletedAt" is NULL' },
      { isNull: false, expected: '"deletedAt" is NOT NULL' },
    ])(
      'should translate IsNullNode with isNull=$isNull',
      ({ isNull, expected }) => {
        const valuesParams: unknown[] = [];
        const visitor = new PostgresSQLAstVisitor(
          valuesParams,
          (field) => `"${field}"`,
        );

        const sql = buildIsNullNode(
          isNull,
          buildFieldNode('deletedAt'),
        ).accept(visitor);

        expect(sql).toBe(expected);
        expect(valuesParams).toStrictEqual([]);
      },
    );

    it('should translate BetweenNode with literal bounds', () => {
      const valuesParams: unknown[] = [];
      const visitor = new PostgresSQLAstVisitor(
        valuesParams,
        (field) => `"${field}"`,
      );
      const node = buildBetweenNode(
        buildFieldNode('score'),
        buildLiteralNode(1.5),
        buildLiteralNode(90),
      );

      const sql = node.accept(visitor);

      expect(sql).toBe('"score" BETWEEN $1 AND $2');
      expect(valuesParams).toStrictEqual([1.5, 90]);
    });

    it('should translate BetweenNode with mixed field and literal bounds', () => {
      const valuesParams: unknown[] = [];
      const visitor = new PostgresSQLAstVisitor(
        valuesParams,
        (field) => `"${field}"`,
      );
      const node = buildBetweenNode(
        buildFieldNode('score'),
        buildFieldNode('minScore'),
        buildLiteralNode(100),
      );

      const sql = node.accept(visitor);

      expect(sql).toBe('"score" BETWEEN "minScore" AND $1');
      expect(valuesParams).toStrictEqual([100]);
    });

    it('should translate NotNode wrapping its inner expression', () => {
      const valuesParams: unknown[] = [];
      const visitor = new PostgresSQLAstVisitor(
        valuesParams,
        (field) => `"${field}"`,
      );
      const node = buildNotNode(
        buildInNode(
          buildFieldNode('status'),
          buildArrayNode([
            buildLiteralNode('archived'),
            buildLiteralNode('deleted'),
          ]),
        ),
      );

      const sql = node.accept(visitor);

      expect(sql).toBe('NOT ("status" IN ($1, $2))');
      expect(valuesParams).toStrictEqual(['archived', 'deleted']);
    });
  });

  describe('logical nodes', () => {
    it.for([
      { operator: '&&' as Ast.NodeLogicalOperator, sqlOperator: 'AND' },
      { operator: '||' as Ast.NodeLogicalOperator, sqlOperator: 'OR' },
    ])(
      'should join operands with $sqlOperator for $operator',
      ({ operator, sqlOperator }) => {
        const valuesParams: unknown[] = [];
        const visitor = new PostgresSQLAstVisitor(valuesParams);
        const node = buildLogicalNode(operator, [
          buildComparisonNode(
            buildFieldNode('a'),
            '==',
            buildLiteralNode(1),
          ),
          buildComparisonNode(
            buildFieldNode('b'),
            '==',
            buildLiteralNode(2),
          ),
        ]);

        const sql = node.accept(visitor);

        expect(sql).toBe(`a = $1 ${sqlOperator} b = $2`);
        expect(valuesParams).toStrictEqual([1, 2]);
      },
    );

    it('should flatten nested logical nodes with the same operator', () => {
      const valuesParams: unknown[] = [];
      const visitor = new PostgresSQLAstVisitor(valuesParams);
      const node = buildLogicalNode('&&', [
        buildComparisonNode(buildFieldNode('a'), '==', buildLiteralNode(1)),
        buildLogicalNode('&&', [
          buildComparisonNode(buildFieldNode('b'), '==', buildLiteralNode(2)),
          buildComparisonNode(buildFieldNode('c'), '==', buildLiteralNode(3)),
        ]),
      ]);

      const sql = node.accept(visitor);

      expect(sql).toBe('a = $1 AND b = $2 AND c = $3');
      expect(valuesParams).toStrictEqual([1, 2, 3]);
    });

    it('should wrap nested logical nodes with a different operator', () => {
      const valuesParams: unknown[] = [];
      const visitor = new PostgresSQLAstVisitor(valuesParams);
      const node = buildLogicalNode('&&', [
        buildComparisonNode(buildFieldNode('role'), '==', buildLiteralNode('admin')),
        buildLogicalNode('||', [
          buildComparisonNode(buildFieldNode('active'), '==', buildLiteralNode(true)),
          buildComparisonNode(buildFieldNode('verified'), '==', buildLiteralNode(true)),
        ]),
      ]);

      const sql = node.accept(visitor);

      expect(sql).toBe('role = $1 AND (active = $2 OR verified = $3)');
      expect(valuesParams).toStrictEqual(['admin', true, true]);
    });

    it('should wrap IsNullNode and BetweenNode operands inside a logical node', () => {
      const valuesParams: unknown[] = [];
      const visitor = new PostgresSQLAstVisitor(valuesParams);
      const node = buildLogicalNode('&&', [
        buildIsNullNode(true, buildFieldNode('deletedAt')),
        buildBetweenNode(
          buildFieldNode('rate'),
          buildLiteralNode(3),
          buildLiteralNode(5),
        ),
      ]);

      const sql = node.accept(visitor);

      expect(sql).toBe('(deletedAt is NULL) AND (rate BETWEEN $1 AND $2)');
      expect(valuesParams).toStrictEqual([3, 5]);
    });

    it.for([
      {
        description: 'LiteralNode',
        invalidOperand: buildLiteralNode(1),
      },
      {
        description: 'ArrayNode',
        invalidOperand: buildArrayNode([buildLiteralNode(1)]),
      },
    ])(
      'should throw SyntaxError when a logical node contains $description',
      ({ invalidOperand }) => {
        const visitor = new PostgresSQLAstVisitor();
        const node = buildLogicalNode('&&', [
          buildComparisonNode(buildFieldNode('a'), '==', buildLiteralNode(1)),
          invalidOperand,
        ]);

        expect(() => node.accept(visitor)).toThrow(SyntaxError);
      },
    );
  });
});
