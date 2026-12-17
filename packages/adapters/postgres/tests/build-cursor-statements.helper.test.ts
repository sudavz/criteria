import { type CursorPayload } from '@criteria-ts/core';
import { describe, expect, it } from 'vitest';
import { buildCursorStatements } from '../src/helper/build-cursor-statements.helper';

describe('buildCursorStatements', () => {
  describe('single cursor criterion', () => {
    it.for([
      {
        cursor: [['id', 10, 'ASC']] as CursorPayload,
        expectedWhere: '("id" > $1)',
        expectedOrderBy: ['"id" ASC'],
        expectedValues: [10],
      },
      {
        cursor: [['createdAt', '2026-01-01', 'DESC']] as CursorPayload,
        expectedWhere: '("createdAt" < $1)',
        expectedOrderBy: ['"createdAt" DESC'],
        expectedValues: ['2026-01-01'],
      },
    ])(
      'should build keyset predicate and orderBy for $cursor',
      ({ cursor, expectedWhere, expectedOrderBy, expectedValues }) => {
        const valuesParams: unknown[] = [];

        const result = buildCursorStatements(cursor, valuesParams);

        expect(result).toStrictEqual({
          where: expectedWhere,
          orderByFields: expectedOrderBy,
        });
        expect(valuesParams).toStrictEqual(expectedValues);
      },
    );
  });

  describe('multiple cursor criteria', () => {
    it('should build a two-field keyset comparison with mixed sort directions', () => {
      const valuesParams: unknown[] = [];
      const cursor: CursorPayload = [
        ['createdAt', '2026-01-01', 'DESC'],
        ['id', 42, 'ASC'],
      ];

      const result = buildCursorStatements(cursor, valuesParams);

      expect(result).toStrictEqual({
        where: '("createdAt" < $1 OR ("createdAt" = $1 AND "id" > $2))',
        orderByFields: ['"createdAt" DESC', '"id" ASC'],
      });
      expect(valuesParams).toStrictEqual(['2026-01-01', 42]);
    });

    it('should build a three-field keyset comparison with alias and fieldMap', () => {
      const valuesParams: unknown[] = [];
      const cursor: CursorPayload = [
        ['publicationDate', '2026-01-01', 'DESC'],
        ['name', 'Dune', 'ASC'],
        ['id', 10, 'DESC'],
      ];

      const result = buildCursorStatements(cursor, valuesParams, {
        defaultAlias: 'b',
        fieldMap: {
          publicationDate: { field: 'publication_date' },
        },
      });

      expect(result).toStrictEqual({
        where:
          '(b."publication_date" < $1 OR (b."publication_date" = $1 AND b."name" > $2) OR (b."publication_date" = $1 AND b."name" = $2 AND b."id" < $3))',
        orderByFields: [
          'b."publication_date" DESC',
          'b."name" ASC',
          'b."id" DESC',
        ],
      });
      expect(valuesParams).toStrictEqual(['2026-01-01', 'Dune', 10]);
    });

    it('should continue placeholder numbering when valuesParams already contains values', () => {
      const valuesParams: unknown[] = ['published', 4];
      const cursor: CursorPayload = [
        ['rate', 4, 'DESC'],
        ['id', 99, 'ASC'],
      ];

      const result = buildCursorStatements(cursor, valuesParams);

      expect(result).toStrictEqual({
        where: '("rate" < $3 OR ("rate" = $3 AND "id" > $4))',
        orderByFields: ['"rate" DESC', '"id" ASC'],
      });
      expect(valuesParams).toStrictEqual(['published', 4, 4, 99]);
    });
  });

  describe('invalid inputs', () => {
    it('should throw Error when sort direction is not supported', () => {
      const valuesParams: unknown[] = [];
      const cursor = [['id', 1, 'INVALID']] as unknown as CursorPayload;

      expect(() => buildCursorStatements(cursor, valuesParams)).toThrow(
        'Sort type is not supported',
      );
    });

    it('should throw Error when a cursor field name is invalid', () => {
      const valuesParams: unknown[] = [];
      const cursor = [['123invalid', 1, 'ASC']] as CursorPayload;

      expect(() => buildCursorStatements(cursor, valuesParams)).toThrow(
        'The field name is invalid',
      );
    });
  });
});
