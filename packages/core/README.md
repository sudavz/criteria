# Criteria

[![TypeScript](https://img.shields.io/badge/TypeScript-6.x-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](./LICENSE)

`Criteria` is a TypeScript library that implements the Criteria pattern to specify, validate, and transport complex search, filtering, and pagination intent across application layers.

## Installation

```bash
npm install @criteria-ts/core
```

## Quick Start

```typescript
import { Criteria } from '@criteria-ts/core';

const criteria = Criteria.create({
  filter: {
    firstName: { $eq: 'Alan' },
    lastName: { $eq: 'Turing' },
  },
});
```

## Usage

### Filters

#### Operations

Operations are actions performed on a field or value, such as comparing values for equality, evaluating logical conditions, or checking whether an item belongs to a list.

#### Field Operators

**Basic syntax:**

```json
{
  "<field>": { "<operator>": "<field or value or expression>" }
}
```

For comparisons, prefix a field reference with `$`, as in `"$username"`. The three text operators always treat their input as literal text, including a leading `$`.

You can combine multiple fields in the same filter object. They are joined with an implicit AND, so all conditions must be true.

|  Operator  |                        Description                         |
| :--------: | :--------------------------------------------------------: |
| `$between` |        Checks if a value is within a specific range        |
| `$isNull`  |              Checks if a value is null or not              |
|   `$eq`    |          Checks that a value is equal to another           |
|   `$ne`    |        Checks that a value is not equal to another         |
|   `$gte`   |  Checks that a value is greater than or equal to another   |
|   `$gt`    |        Checks that a value is greater than another         |
|   `$lte`   |    Checks that a value is less than or equal to another    |
|   `$lt`    |          Checks that a value is less than another          |
|   `$in`    |   Checks if a value is contained within a list of values   |
|   `$nin`   | Checks if a value is not contained within a list of values |
| `$contains` | Matches text anywhere in the field |
| `$startsWith` | Matches text at the beginning of the field |
| `$endsWith` | Matches text at the end of the field |

Text operators accept a non-empty string and preserve whitespace. Matching is case-sensitive and accent-sensitive. For example, `report.pdf` starts with `report`, contains `port`, and ends with `.pdf`.

**Examples:**

```typescript
{
  email: { $eq: 'wtf@example.com' },
}
```

```typescript
{
  age: { $gte: 18, $lt: 35 },
}
```

```typescript
{
  pilotName: { $in: ['leclerc', 'hammilton', 'alonso', 'perez'] },
}
```

```typescript
{
  trackId: { $isNull: true },
}
```

```typescript
{
  score: { $between: [1.3, 90] },
}
```

```typescript
{
  lapTime: { $lt: '$personalBest' },
}
```

#### Logical Operators

| Operator |                  Description                   |
| :------: | :--------------------------------------------: |
|  `$and`  |     Evaluates that all conditions are true     |
|  `$or`   | Evaluates that at least one condition is true  |
|  `$nor`  | Evaluates that none of the conditions are true |
|  `$not`  |             Negates an expression              |

**Examples:**

```typescript
{
  $and: [
    { pilotName: { $eq: 'alonso' } },
    { finishPosition: { $lte: 3 } },
  ],
}
```

```typescript
{
  $or: [
    { username: { $in: ['daana', 'blasteer'] } },
    { role: { $eq: 'maintainer' } },
  ],
}
```

```typescript
{
  $nor: [
    { status: { $eq: 'archived' } },
    { deletedAt: { $isNull: false } },
  ],
}
```

```typescript
{
  $not: {
    $or: [
      { username: { $eq: 'torlvals' } },
      { username: { $eq: 'robCMartin' } },
    ],
  },
}
```

### Order by

Use `orderBy` to specify sort fields in priority order. Each field takes a direction of `ASC` or `DESC` and follows the same field-name rules as filters.

The following examples sort by `age` in ascending order, then by `id` in descending order when ages are equal.

**Object**

```typescript
const criteria = Criteria.create({
  orderBy: {
    age: 'ASC',
    id: 'DESC',
  },
});
```

**Array of field and direction pairs**

Repeating a field name in the array throws `InvalidOrderBy`.

```typescript
const criteria = Criteria.create({
  orderBy: [
    ['age', 'ASC'],
    ['id', 'DESC'],
  ],
});
```

**`Map` from field to direction**

```typescript
const criteria = Criteria.create({
  orderBy: new Map([
    ['age', 'ASC'],
    ['id', 'DESC'],
  ]),
});
```

### Pagination

To paginate results, pass a plain object with either `page` or `cursor`. You can also pass a `Pagination` instance created with `Pagination.byPage` or `Pagination.byCursor`.

#### Using Page Number

```typescript
import { Criteria } from '@criteria-ts/core';

const criteria = Criteria.create({
  filter: {
    programmingLanguage: { $in: ['C', 'Lisp'] },
    age: { $gte: 18 },
  },
  pagination: { page: 3 },
  orderBy: {
    age: 'ASC',
    id: 'DESC',
  },
  limit: 15,
});
```

> **Note:** If you specify pagination, you also need a page size (`limit`); otherwise, `Criteria` throws an exception. In your query adapter, use the page number and limit to calculate the offset (`OFFSET = (page - 1) * limit`), or use the cursor criteria to select the next results. Apply `limit` to control how many results each query returns.

#### Using Cursor

A `CursorPayload` is a list of criteria. Each criterion contains a field name, a value, and a sort direction.

To use them in a query, translate them into conditions and apply their sort order in your query adapter.

`Criteria.create` throws `InvalidPagination` if cursor pagination is combined with a non-empty `orderBy`. Omit `orderBy` or pass an empty collection.

```typescript
import { Criteria, type CursorPayload } from '@criteria-ts/core';

const cursor: CursorPayload = [
  ['isPinned', true, 'DESC'],
  ['publishedAt', '1989-02-25 11:56:26.472 -0500', 'DESC'],
  ['authorUsername', 'richstallman', 'ASC'],
  ['id', 32, 'DESC'],
];

const postsCriteria = Criteria.create({
  filter: {
    status: { $eq: 'published' },
    topic: { $in: ['programming', 'free-software'] },
    deletedAt: { $isNull: true },
  },
  pagination: { cursor },
  limit: 30,
});
```

> **Note:** If you serialize the cursor before exposing it to external layers, you must remember to deserialize it before constructing your Criteria object.

## Query adapters

A query adapter translates a `Criteria` instance into the query format a data source expects. This lets your application describe which records to retrieve using domain field names while keeping storage-specific details in the data access layer.

### How it works

1. **Core.** Use `Criteria.create` to define and validate filters, sort order, pagination, and limits.
2. **Query adapter.** Pass the resulting `Criteria` instance to the adapter. It builds the parts of the query that depend on your criteria. For example, it can map a domain field such as `publicationDate` to a stored field named `publication_date`.
3. **Database client.** Use the adapter's output to complete the query. The client executes the query and returns the matching records.

### Official adapters

- **[PostgreSQL](https://github.com/sudavz/criteria/blob/main/packages/adapters/postgres/README.md)** (`@criteria-ts/postgres-adapter`) generates parameterized SQL clauses and returns the values separately. It supports field mapping, table aliases, and pagination by page number or cursor.

### Updating custom adapters

**Breaking change for adapter authors.** Implementations of `AstVisitor` must now provide `visitContainsNode`, `visitStartsWithNode`, and `visitEndsWithNode`. Each node provides the target field in `field` and the literal search string in `text`.

## Development

This library is currently under active development. If you encounter any bugs or areas for improvement, feel free to open an issue or submit a Pull Request.
