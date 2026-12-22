# @criteria-ts/postgres-adapter

[![TypeScript](https://img.shields.io/badge/TypeScript-6.x-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](./LICENSE)

PostgreSQL adapter for `@criteria-ts/core`. It translates a `Criteria` instance into parameterized PostgreSQL SQL clauses (`WHERE`, `ORDER BY`, `OFFSET`, `LIMIT`) and an ordered `values` array, independent of any database driver.

## Installation

```bash
npm install @criteria-ts/core @criteria-ts/postgres-adapter
```

## Quick Start

```typescript
import { Criteria } from '@criteria-ts/core';
import postgresSqlAdapter from '@criteria-ts/postgres-adapter';

type Book = {
  author: string;
  rate: number;
  status: string;
};

const criteria = Criteria.create<Book>({
  filter: {
    author: { $eq: 'Ursula K. Le Guin' },
    rate: { $gte: 4 },
    status: { $in: ['published', 'active'] },
  },
  orderBy: { rate: 'DESC' },
  limit: 10,
});

const result = postgresSqlAdapter(criteria, { defaultAlias: 'b' });
```

Output:

```typescript
{
  fullSql: 'WHERE (b."author" = $1 AND b."rate" >= $2 AND b."status" IN ($3, $4)) ORDER BY b."rate" DESC  LIMIT 10',
  sql: {
    where: '(b."author" = $1 AND b."rate" >= $2 AND b."status" IN ($3, $4))',
    orderBy: 'b."rate" DESC',
    offset: null,
    limit: 10,
  },
  values: ['Ursula K. Le Guin', 4, 'published', 'active'],
}
```

> **Note:** Both default (`import postgresSqlAdapter from '@criteria-ts/postgres-adapter'`) and named (`import { postgresSqlAdapter } from '@criteria-ts/postgres-adapter'`) imports are supported.

## Usage

### Composing SQL Queries

Pass `result.fullSql` and `result.values` directly into your query string, or use `result.sql` when you need individual clauses:

```typescript
const { fullSql, sql, values } = postgresSqlAdapter(criteria, {
  defaultAlias: 'b',
});

// Full trailing clauses
const query = `
  SELECT b.id, b.author, b.rate, b.status
  FROM books AS b
  ${fullSql}
`;

// Individual clauses
const whereClause = sql.where ? `WHERE ${sql.where}` : '';
const orderByClause = sql.orderBy ? `ORDER BY ${sql.orderBy}` : '';
const offsetClause = sql.offset !== null ? `OFFSET ${sql.offset}` : '';
const limitClause = sql.limit !== null ? `LIMIT ${sql.limit}` : '';
```

> **Note:** `sql.where` and `sql.orderBy` omit the `WHERE` and `ORDER BY` keywords and default to `''` when empty. Parameter placeholders in `sql.where` always start at `$1`, so keep dynamic filter conditions inside `Criteria` instead of prepending manual `$1` parameters to the same `WHERE` clause.

### Mapping Fields and Table Aliases

Use `defaultAlias` to prefix all columns with a table alias, and `fieldMap` to map Criteria field names to database columns or override the alias per field (for joined tables or unaliased expressions):

```typescript
import { Criteria } from '@criteria-ts/core';
import postgresSqlAdapter, {
  type AdapterOptions,
} from '@criteria-ts/postgres-adapter';

const criteria = Criteria.create({
  filter: {
    authorName: { $eq: 'Frank Herbert' },
    publicationDate: { $gte: '1965-01-01' },
    totalViews: { $gt: 1000 },
  },
  orderBy: {
    publicationDate: 'DESC',
    id: 'ASC',
  },
  limit: 20,
});

const options: AdapterOptions = {
  defaultAlias: 'b',
  fieldMap: {
    authorName: { alias: 'a', field: 'name' },
    publicationDate: { field: 'publication_date' },
    totalViews: { alias: '', field: 'total_views' },
  },
};

const result = postgresSqlAdapter(criteria, options);
```

Output:

```typescript
{
  fullSql: 'WHERE (a."name" = $1 AND b."publication_date" >= $2 AND "total_views" > $3) ORDER BY b."publication_date" DESC, b."id" ASC  LIMIT 20',
  sql: {
    where: '(a."name" = $1 AND b."publication_date" >= $2 AND "total_views" > $3)',
    orderBy: 'b."publication_date" DESC, b."id" ASC',
    offset: null,
    limit: 20,
  },
  values: ['Frank Herbert', '1965-01-01', 1000],
}
```

> **Note:** Setting `alias: ''` inside a `fieldMap` entry clears `defaultAlias` for that field. For joined columns, use `fieldMap` with `alias` and `field` rather than dotted field names, because resolved field names are quoted as a single identifier (`"field"`). Only pass trusted static identifiers as aliases.

### Pagination

#### Using Page Number

Page pagination computes `offset = (page - 1) * limit`:

```typescript
import { Criteria } from '@criteria-ts/core';
import postgresSqlAdapter from '@criteria-ts/postgres-adapter';

const criteria = Criteria.create({
  filter: { status: { $eq: 'published' } },
  orderBy: { rate: 'DESC', id: 'ASC' },
  pagination: { page: 3 },
  limit: 15,
});

const result = postgresSqlAdapter(criteria, { defaultAlias: 'b' });
```

Output:

```typescript
{
  fullSql: 'WHERE (b."status" = $1) ORDER BY b."rate" DESC, b."id" ASC OFFSET 30 LIMIT 15',
  sql: {
    where: '(b."status" = $1)',
    orderBy: 'b."rate" DESC, b."id" ASC',
    offset: 30,
    limit: 15,
  },
  values: ['published'],
}
```

#### Using Cursor

Cursor pagination generates keyset comparison conditions (`<` for `DESC`, `>` for `ASC`) along with matching `ORDER BY` clauses. Cursor parameter values are appended after filter values in `values`:

```typescript
import { Criteria, type CursorPayload } from '@criteria-ts/core';
import postgresSqlAdapter from '@criteria-ts/postgres-adapter';

const cursor: CursorPayload = [
  ['publicationDate', '2026-01-01', 'DESC'],
  ['id', 42, 'ASC'],
];

const criteria = Criteria.create({
  filter: { status: { $eq: 'published' } },
  pagination: { cursor },
  limit: 20,
});

const result = postgresSqlAdapter(criteria, {
  defaultAlias: 'b',
  fieldMap: { publicationDate: { field: 'publication_date' } },
});
```

Output:

```typescript
{
  fullSql: 'WHERE (b."status" = $1) AND (b."publication_date" < $2 OR (b."publication_date" = $2 AND b."id" > $3)) ORDER BY b."publication_date" DESC, b."id" ASC  LIMIT 20',
  sql: {
    where: '(b."status" = $1) AND (b."publication_date" < $2 OR (b."publication_date" = $2 AND b."id" > $3))',
    orderBy: 'b."publication_date" DESC, b."id" ASC',
    offset: null,
    limit: 20,
  },
  values: ['published', '2026-01-01', 42],
}
```

### Supported Operators

| Criteria Operator | PostgreSQL Translation    |
| :---------------: | :------------------------ |
|       `$eq`       | `=`                       |
|       `$ne`       | `!=`                      |
|       `$gt`       | `>`                       |
|      `$gte`       | `>=`                      |
|       `$lt`       | `<`                       |
|      `$lte`       | `<=`                      |
|       `$in`       | `IN ($1, ...)`            |
|      `$nin`       | `NOT (... IN ($1, ...))`  |
|     `$isNull`     | `is NULL` / `is NOT NULL` |
|    `$between`     | `BETWEEN ... AND ...`     |
|    `$contains`    | `LIKE` with `%text%`       |
|   `$startsWith`   | `LIKE` with `text%`        |
|    `$endsWith`    | `LIKE` with `%text`        |
|      `$and`       | `AND`                     |
|       `$or`       | `OR`                      |
|      `$not`       | `NOT (...)`               |
|      `$nor`       | `NOT (... OR ...)`        |

### Literal text matching

Pass a non-empty string to `$contains`, `$startsWith`, or `$endsWith`. The adapter uses `COLLATE "C"` for case-sensitive and accent-sensitive matching on text columns.

The adapter adds wildcards to the bound parameter and escapes literal `%`, `_`, and `!` with `ESCAPE '!'`. For example, searching for `50%` with `$contains` binds `%50!%%`. The percent sign after `50` must appear in the stored text.

## API

### `postgresSqlAdapter(criteria, options?)`

- `criteria`: A `Criteria` instance created with `Criteria.create(...)`.
- `options` (`AdapterOptions`, optional):
  - `defaultAlias?: string`: Default table alias prepended to resolved columns.
  - `fieldMap?: FieldMap` (`Record<string, { field?: string; alias?: string }>`): Maps Criteria field names to column names and/or overrides `defaultAlias`.
- Returns `{ fullSql, sql: { where, orderBy, offset, limit }, values }`.
- Throws `Error` if a resolved field name fails `fieldNameRegex` from `@criteria-ts/core` or if a cursor criterion uses an unsupported sort direction.

## Development

This library is currently under active development. If you encounter any bugs or areas for improvement, feel free to open an issue or submit a Pull Request.
