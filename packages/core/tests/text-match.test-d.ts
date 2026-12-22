import { expectTypeOf, test } from 'vitest';
import type { CriteriaOptions } from '../src/criteria.js';

type Filter = CriteriaOptions<{
  title: string;
  subtitle: string | null;
  category: 'book' | 'article';
  pages: number;
  published: boolean;
  tags: string[];
}>['filter'];

test('text filters accept partial matches on string fields', () => {
  expectTypeOf({
    title: { $contains: 'a' },
    subtitle: { $startsWith: 'b' },
    category: { $endsWith: 'ook' },
  }).toExtend<Filter>();
});

test('text filters reject non-string operands and non-text fields', () => {
  expectTypeOf({ title: { $contains: 1 } }).not.toExtend<Filter>();
  expectTypeOf({ pages: { $startsWith: '1' } }).not.toExtend<Filter>();
  expectTypeOf({ published: { $endsWith: 'e' } }).not.toExtend<Filter>();
  expectTypeOf({ tags: { $contains: 'a' } }).not.toExtend<Filter>();
});
