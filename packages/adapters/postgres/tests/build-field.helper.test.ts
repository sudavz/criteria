import { describe, expect, it } from 'vitest';
import { buildField } from '../src/helper/build-field.helper';

describe('buildField', () => {
  describe('valid field names', () => {
    it.for([
      { field: 'id', expected: '"id"' },
      { field: 'user_name', expected: '"user_name"' },
      { field: '_privateField1', expected: '"_privateField1"' },
      { field: '  username  ', expected: '"username"' },
      { field: 'profile.email', expected: '"profile.email"' },
    ])(
      'should quote $field without alias as $expected',
      ({ field, expected }) => {
        expect(buildField(field)).toBe(expected);
      },
    );
  });

  describe('defaultAlias option', () => {
    it.for([
      { field: 'author', defaultAlias: 'b', expected: 'b."author"' },
      { field: 'author', defaultAlias: '  b  ', expected: 'b."author"' },
      { field: 'author', defaultAlias: '', expected: '"author"' },
      { field: 'author', defaultAlias: '   ', expected: '"author"' },
    ])(
      'should resolve $field with defaultAlias "$defaultAlias" as $expected',
      ({ field, defaultAlias, expected }) => {
        expect(buildField(field, { defaultAlias })).toBe(expected);
      },
    );
  });

  describe('fieldMap option', () => {
    it('should rename a mapped field', () => {
      const result = buildField('publicationDate', {
        fieldMap: {
          publicationDate: { field: 'publication_date' },
        },
      });

      expect(result).toBe('"publication_date"');
    });

    it('should combine defaultAlias with a mapped field name', () => {
      const result = buildField('publicationDate', {
        defaultAlias: 'b',
        fieldMap: {
          publicationDate: { field: 'publication_date' },
        },
      });

      expect(result).toBe('b."publication_date"');
    });

    it('should override defaultAlias with the mapped field alias', () => {
      const result = buildField('authorName', {
        defaultAlias: 'b',
        fieldMap: {
          authorName: { alias: 'a', field: 'name' },
        },
      });

      expect(result).toBe('a."name"');
    });

    it('should allow overriding only the alias in fieldMap', () => {
      const result = buildField('email', {
        defaultAlias: 'u',
        fieldMap: {
          email: { alias: 'p' },
        },
      });

      expect(result).toBe('p."email"');
    });

    it('should allow clearing defaultAlias with an empty alias in fieldMap', () => {
      const result = buildField('createdAt', {
        defaultAlias: 'u',
        fieldMap: {
          createdAt: { alias: '', field: 'created_at' },
        },
      });

      expect(result).toBe('"created_at"');
    });

    it('should trim mapped field and alias values', () => {
      const result = buildField('createdAt', {
        fieldMap: {
          createdAt: { alias: '  t  ', field: '  created_at  ' },
        },
      });

      expect(result).toBe('t."created_at"');
    });

    it('should fall back to the original field and defaultAlias when the field is not in fieldMap', () => {
      const result = buildField('rate', {
        defaultAlias: 'b',
        fieldMap: {
          publicationDate: { alias: 'm', field: 'publication_date' },
        },
      });

      expect(result).toBe('b."rate"');
    });
  });

  describe('invalid field names', () => {
    it.for([
      '',
      '   ',
      '123field',
      'user-name',
      'user name',
      'user..name',
      'user.',
      '.user',
      'user; DROP TABLE users',
    ])('should throw Error when field is "%s"', (field) => {
      expect(() => buildField(field)).toThrow('The field name is invalid');
    });

    it('should throw Error when fieldMap resolves to an invalid field name', () => {
      expect(() =>
        buildField('createdAt', {
          fieldMap: {
            createdAt: { field: '123_invalid' },
          },
        }),
      ).toThrow('The field name is invalid');
    });
  });
});
