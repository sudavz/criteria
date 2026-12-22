import {
  Criteria,
  type CursorPayload,
  type Grammar,
  type OrderByRaw,
  type Sort,
} from '@criteria-ts/core';
import { describe, expect, it } from 'vitest';
import defaultAdapter, {
  postgresSqlAdapter as namedAdapter,
} from '../src';
import { postgresSqlAdapter } from '../src/postgres-sql.adapter';

type Book = {
  id: number;
  author: string;
  coAuthor: string;
  rate: number;
  minRate: number;
  maxRate: number;
  status: string;
  active: boolean;
  deletedAt: string | null;
  publicationDate: string;
};

describe('postgresSqlAdapter', () => {
  it('should expose postgresSqlAdapter as default and named export', () => {
    expect(defaultAdapter).toBe(postgresSqlAdapter);
    expect(namedAdapter).toBe(postgresSqlAdapter);
  });

  it('should return empty clauses for an empty Criteria', () => {
    const criteria = Criteria.create<Book>();

    const result = postgresSqlAdapter(criteria);

    expect(result).toStrictEqual({
      fullSql: '',
      sql: {
        where: '',
        orderBy: '',
        offset: null,
        limit: null,
      },
      values: [],
    });
  });

  describe('filter translation', () => {
    const filterCases: {
      description: string;
      filter: Grammar.ExpressionWithBooleanReturn<Book>;
      expectedWhere: string;
      expectedValues: unknown[];
    }[] = [
      {
        description: '$eq comparison',
        filter: { author: { $eq: 'Ursula K. Le Guin' } },
        expectedWhere: '("author" = $1)',
        expectedValues: ['Ursula K. Le Guin'],
      },
      {
        description: '$ne comparison',
        filter: { status: { $ne: 'archived' } },
        expectedWhere: '("status" != $1)',
        expectedValues: ['archived'],
      },
      {
        description: '$gt and $lte comparisons on the same field',
        filter: { rate: { $gt: 2, $lte: 5 } },
        expectedWhere: '("rate" > $1 AND "rate" <= $2)',
        expectedValues: [2, 5],
      },
      {
        description: '$gte and $lt comparisons on the same field',
        filter: { rate: { $gte: 1, $lt: 4 } },
        expectedWhere: '("rate" >= $1 AND "rate" < $2)',
        expectedValues: [1, 4],
      },
      {
        description: 'field-to-field comparison',
        filter: { rate: { $lt: '$maxRate' } },
        expectedWhere: '("rate" < "maxRate")',
        expectedValues: [],
      },
      {
        description: '$contains with a literal field-like string',
        filter: { author: { $contains: '$coAuthor' } },
        expectedWhere: `("author" COLLATE "C" LIKE $1 ESCAPE '!')`,
        expectedValues: ['%$coAuthor%'],
      },
      {
        description: '$startsWith with punctuation and wildcards',
        filter: { author: { $startsWith: "O'Brien!_50%" } },
        expectedWhere: `("author" COLLATE "C" LIKE $1 ESCAPE '!')`,
        expectedValues: ["O'Brien!!!_50!%%"],
      },
      {
        description: '$endsWith with a literal backslash and whitespace',
        filter: { author: { $endsWith: ' \\Draft ' } },
        expectedWhere: `("author" COLLATE "C" LIKE $1 ESCAPE '!')`,
        expectedValues: ['% \\Draft '],
      },
      {
        description: '$nor across all three text operators',
        filter: {
          $nor: [
            { author: { $startsWith: 'A' } },
            { author: { $contains: 'li' } },
            { author: { $endsWith: 'e' } },
          ],
        },
        expectedWhere:
          `(NOT ("author" COLLATE "C" LIKE $1 ESCAPE '!' OR ` +
          `"author" COLLATE "C" LIKE $2 ESCAPE '!' OR ` +
          `"author" COLLATE "C" LIKE $3 ESCAPE '!'))`,
        expectedValues: ['A%', '%li%', '%e'],
      },
      {
        description: '$in operator with literals and field reference',
        filter: { author: { $in: ['Le Guin', '$coAuthor'] } },
        expectedWhere: '("author" IN ($1, "coAuthor"))',
        expectedValues: ['Le Guin'],
      },
      {
        description: '$nin operator',
        filter: { status: { $nin: ['draft', 'archived'] } },
        expectedWhere: '(NOT ("status" IN ($1, $2)))',
        expectedValues: ['draft', 'archived'],
      },
      {
        description: '$isNull true',
        filter: { deletedAt: { $isNull: true } },
        expectedWhere: '("deletedAt" is NULL)',
        expectedValues: [],
      },
      {
        description: '$isNull false',
        filter: { deletedAt: { $isNull: false } },
        expectedWhere: '("deletedAt" is NOT NULL)',
        expectedValues: [],
      },
      {
        description: '$between with literal bounds',
        filter: { rate: { $between: [1.5, 4.5] } },
        expectedWhere: '("rate" BETWEEN $1 AND $2)',
        expectedValues: [1.5, 4.5],
      },
      {
        description: '$between with field bounds',
        filter: {
          author: { $between: ['$coAuthor', '$status'] },
        },
        expectedWhere: '("author" BETWEEN "coAuthor" AND "status")',
        expectedValues: [],
      },
      {
        description: 'implicit AND across multiple fields',
        filter: {
          author: { $eq: 'Frank Herbert' },
          active: { $eq: true },
        },
        expectedWhere: '("author" = $1 AND "active" = $2)',
        expectedValues: ['Frank Herbert', true],
      },
      {
        description: '$not over $or',
        filter: {
          $not: {
            $or: [{ status: { $eq: 'draft' } }, { status: { $eq: 'archived' } }],
          },
        },
        expectedWhere: '(NOT ("status" = $1 OR "status" = $2))',
        expectedValues: ['draft', 'archived'],
      },
      {
        description: '$nor operator',
        filter: {
          $nor: [
            { status: { $eq: 'archived' } },
            { deletedAt: { $isNull: false } },
          ],
        },
        expectedWhere: '(NOT ("status" = $1 OR ("deletedAt" is NOT NULL)))',
        expectedValues: ['archived'],
      },
      {
        description: 'nested $and containing $or',
        filter: {
          $and: [
            { active: { $eq: true } },
            {
              $or: [
                { rate: { $gte: 4 } },
                { author: { $eq: 'Ursula K. Le Guin' } },
              ],
            },
          ],
        },
        expectedWhere: '("active" = $1 AND ("rate" >= $2 OR "author" = $3))',
        expectedValues: [true, 4, 'Ursula K. Le Guin'],
      },
    ];

    it.for(filterCases)(
      'should translate $description',
      ({ filter, expectedWhere, expectedValues }) => {
        const criteria = Criteria.create<Book>({ filter });

        const result = postgresSqlAdapter(criteria);

        expect(result).toStrictEqual({
          fullSql: `WHERE ${expectedWhere}`,
          sql: {
            where: expectedWhere,
            orderBy: '',
            offset: null,
            limit: null,
          },
          values: expectedValues,
        });
      },
    );
  });

  it('preserves field mappings and cursor parameters with nested text filters', () => {
    const criteria = Criteria.create<Book>({
      filter: {
        active: { $eq: true },
        $or: [
          { author: { $contains: '100%' } },
          { $not: { coAuthor: { $endsWith: '_test' } } },
        ],
      },
      pagination: { cursor: [['id', 42, 'ASC']] },
      limit: 10,
    });

    const result = postgresSqlAdapter(criteria, {
      defaultAlias: 'b',
      fieldMap: { coAuthor: { alias: 'a', field: 'full_name' } },
    });

    expect(result.sql.where).toBe(
      `(b."active" = $1 AND (b."author" COLLATE "C" LIKE $2 ESCAPE '!' OR NOT (a."full_name" COLLATE "C" LIKE $3 ESCAPE '!'))) AND (b."id" > $4)`,
    );
    expect(result.values).toEqual([true, '%100!%%', '%!_test', 42]);
  });

  describe('orderBy and limit', () => {
    const orderByCases: {
      description: string;
      orderBy: OrderByRaw<Book>;
    }[] = [
      {
        description: 'object input',
        orderBy: { rate: 'DESC', id: 'ASC' },
      },
      {
        description: 'array input',
        orderBy: [
          ['rate', 'DESC'],
          ['id', 'ASC'],
        ],
      },
      {
        description: 'Map input',
        orderBy: new Map<keyof Book, Sort>([
          ['rate', 'DESC'],
          ['id', 'ASC'],
        ]),
      },
    ];

    it.for(orderByCases)(
      'should translate orderBy from $description',
      ({ orderBy }) => {
        const criteria = Criteria.create<Book>({ orderBy });

        const result = postgresSqlAdapter(criteria);

        expect(result).toStrictEqual({
          fullSql: 'ORDER BY "rate" DESC, "id" ASC',
          sql: {
            where: '',
            orderBy: '"rate" DESC, "id" ASC',
            offset: null,
            limit: null,
          },
          values: [],
        });
      },
    );

    it('should translate limit without filters or pagination', () => {
      const criteria = Criteria.create<Book>({ limit: 25 });

      const result = postgresSqlAdapter(criteria);

      expect(result).toStrictEqual({
        fullSql: 'LIMIT 25',
        sql: {
          where: '',
          orderBy: '',
          offset: null,
          limit: 25,
        },
        values: [],
      });
    });
  });

  describe('page pagination', () => {
    it.for([
      { page: 1, limit: 10, expectedOffset: 0 },
      { page: 3, limit: 15, expectedOffset: 30 },
      { page: 5, limit: 20, expectedOffset: 80 },
    ])(
      'should calculate offset=$expectedOffset when page=$page and limit=$limit',
      ({ page, limit, expectedOffset }) => {
        const criteria = Criteria.create<Book>({
          pagination: { page },
          orderBy: { id: 'ASC' },
          limit,
        });

        const result = postgresSqlAdapter(criteria);

        expect(result).toStrictEqual({
          fullSql: `ORDER BY "id" ASC OFFSET ${expectedOffset} LIMIT ${limit}`,
          sql: {
            where: '',
            orderBy: '"id" ASC',
            offset: expectedOffset,
            limit,
          },
          values: [],
        });
      },
    );

    it('should combine filter, orderBy, page pagination, and limit', () => {
      const criteria = Criteria.create<Book>({
        filter: {
          status: { $eq: 'published' },
          rate: { $gte: 4 },
        },
        orderBy: {
          rate: 'DESC',
          id: 'ASC',
        },
        pagination: { page: 2 },
        limit: 10,
      });

      const result = postgresSqlAdapter(criteria);

      expect(result).toStrictEqual({
        fullSql:
          'WHERE ("status" = $1 AND "rate" >= $2) ORDER BY "rate" DESC, "id" ASC OFFSET 10 LIMIT 10',
        sql: {
          where: '("status" = $1 AND "rate" >= $2)',
          orderBy: '"rate" DESC, "id" ASC',
          offset: 10,
          limit: 10,
        },
        values: ['published', 4],
      });
    });
  });

  describe('cursor pagination', () => {
    it('should translate cursor pagination without filters', () => {
      const cursor: CursorPayload = [
        ['publicationDate', '2026-01-01', 'DESC'],
        ['id', 10, 'ASC'],
      ];
      const criteria = Criteria.create<Book>({
        pagination: { cursor },
        limit: 20,
      });

      const result = postgresSqlAdapter(criteria);

      expect(result).toStrictEqual({
        fullSql:
          'WHERE ("publicationDate" < $1 OR ("publicationDate" = $1 AND "id" > $2)) ORDER BY "publicationDate" DESC, "id" ASC  LIMIT 20',
        sql: {
          where:
            '("publicationDate" < $1 OR ("publicationDate" = $1 AND "id" > $2))',
          orderBy: '"publicationDate" DESC, "id" ASC',
          offset: null,
          limit: 20,
        },
        values: ['2026-01-01', 10],
      });
    });

    it('should combine filter and cursor pagination preserving parameter order', () => {
      const cursor: CursorPayload = [
        ['rate', 4, 'DESC'],
        ['id', 100, 'ASC'],
      ];
      const criteria = Criteria.create<Book>({
        filter: {
          status: { $in: ['published', 'featured'] },
          deletedAt: { $isNull: true },
        },
        pagination: { cursor },
        limit: 15,
      });

      const result = postgresSqlAdapter(criteria);

      expect(result).toStrictEqual({
        fullSql:
          'WHERE ("status" IN ($1, $2) AND ("deletedAt" is NULL)) AND ("rate" < $3 OR ("rate" = $3 AND "id" > $4)) ORDER BY "rate" DESC, "id" ASC  LIMIT 15',
        sql: {
          where:
            '("status" IN ($1, $2) AND ("deletedAt" is NULL)) AND ("rate" < $3 OR ("rate" = $3 AND "id" > $4))',
          orderBy: '"rate" DESC, "id" ASC',
          offset: null,
          limit: 15,
        },
        values: ['published', 'featured', 4, 100],
      });
    });
  });

  describe('adapter options (defaultAlias and fieldMap)', () => {
    it('should apply defaultAlias and fieldMap across filter, orderBy, and field references', () => {
      const criteria = Criteria.create<Book>({
        filter: {
          author: { $eq: 'Ursula K. Le Guin' },
          rate: { $gte: '$minRate' },
          publicationDate: { $gte: '1969-01-01' },
        },
        orderBy: {
          publicationDate: 'DESC',
          id: 'ASC',
        },
        pagination: { page: 2 },
        limit: 10,
      });

      const result = postgresSqlAdapter(criteria, {
        defaultAlias: 'b',
        fieldMap: {
          publicationDate: { field: 'publication_date' },
          minRate: { alias: 'cfg', field: 'min_rate' },
        },
      });

      expect(result).toStrictEqual({
        fullSql:
          'WHERE (b."author" = $1 AND b."rate" >= cfg."min_rate" AND b."publication_date" >= $2) ORDER BY b."publication_date" DESC, b."id" ASC OFFSET 10 LIMIT 10',
        sql: {
          where:
            '(b."author" = $1 AND b."rate" >= cfg."min_rate" AND b."publication_date" >= $2)',
          orderBy: 'b."publication_date" DESC, b."id" ASC',
          offset: 10,
          limit: 10,
        },
        values: ['Ursula K. Le Guin', '1969-01-01'],
      });
    });

    it('should apply defaultAlias and fieldMap to cursor pagination', () => {
      const cursor: CursorPayload = [
        ['publicationDate', '2026-01-01', 'DESC'],
        ['id', 50, 'ASC'],
      ];
      const criteria = Criteria.create<Book>({
        filter: {
          active: { $eq: true },
        },
        pagination: { cursor },
        limit: 10,
      });

      const result = postgresSqlAdapter(criteria, {
        defaultAlias: 'b',
        fieldMap: {
          publicationDate: { alias: 'm', field: 'publication_date' },
        },
      });

      expect(result).toStrictEqual({
        fullSql:
          'WHERE (b."active" = $1) AND (m."publication_date" < $2 OR (m."publication_date" = $2 AND b."id" > $3)) ORDER BY m."publication_date" DESC, b."id" ASC  LIMIT 10',
        sql: {
          where:
            '(b."active" = $1) AND (m."publication_date" < $2 OR (m."publication_date" = $2 AND b."id" > $3))',
          orderBy: 'm."publication_date" DESC, b."id" ASC',
          offset: null,
          limit: 10,
        },
        values: [true, '2026-01-01', 50],
      });
    });
  });
});
