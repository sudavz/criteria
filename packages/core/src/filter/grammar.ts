export type LiteralExpression = number | boolean | null | string;

export type ValidValueTypes = LiteralExpression | ArrayExpression;

export type ArrayExpression = (LiteralExpression | ArrayExpression)[];

export type FieldExpression = `$${string}`;

type StringAndNumberValid<T> = T extends string | number
  ? T | FieldExpression
  : never;

export type ComparisonOperand<T> = Partial<{
  $eq: T;
  $ne: T;
  $lte: StringAndNumberValid<T>;
  $lt: StringAndNumberValid<T>;
  $gte: StringAndNumberValid<T>;
  $gt: StringAndNumberValid<T>;
}>;

export type ComparisonOperator = keyof ComparisonOperand<ValidValueTypes>;

export type TextMatchOperand<T> = Partial<
  Record<
    '$contains' | '$startsWith' | '$endsWith',
    T extends string ? string : never
  >
>;

export type InOperand = Partial<{
  /**
   * Shorthand to negate an `$in` expression,
   * aligned with the MongoDB syntax.
   *
   * @example
   * ```ts
   * // with $not and $in
   * {
   *   $not: {
   *     y: { $in: [1, 2, 3, 4] },
   *   },
   * }
   *
   * // equivalent with $nin
   * {
   *   y: { $nin: [1, 2, 3, 4] },
   * }
   * ```
   */
  $nin: ArrayExpression;
  $in: ArrayExpression;
}>;

export interface IsNullOperand {
  $isNull: boolean;
}

export interface BetweenOperand<T> {
  $between: [T, T];
}

export type RightSideOperand<T> = Partial<
  InOperand &
    ComparisonOperand<T> &
    TextMatchOperand<T> &
    IsNullOperand &
    BetweenOperand<T>
>;

export type OperationFieldExpression<T> = Partial<{
  [K in keyof T]:
    | BetweenOperand<T[K] extends undefined ? LiteralExpression : T[K]>
    | ComparisonOperand<T extends object ? T[K] : ValidValueTypes>
    | TextMatchOperand<T[K]>
    | IsNullOperand
    | InOperand;
}>;

export type ExpressionWithBooleanReturn<T> =
  OperationFieldExpression<T> | LogicalExpression<T> | NotExpression<T>;

export type LogicalExpression<T> = Partial<{
  $and: ExpressionWithBooleanReturn<T>[];
  $or: ExpressionWithBooleanReturn<T>[];
  /**
   * Shorthand to negate an `$or` expression,
   * aligned with the MongoDB syntax.
   * Requires at least two expressions.
   *
   * @example
   * ```ts
   * // with $not and $or
   * {
   *   $not: {
   *     $or: [{ a: { $eq: 1 } }, { b: { $eq: 2 } }],
   *   },
   * }
   *
   * // equivalent with $nor
   * {
   *   $nor: [{ a: { $eq: 1 } }, { b: { $eq: 2 } }],
   * }
   * ```
   */
  $nor: ExpressionWithBooleanReturn<T>[];
}>;

export type LogicalOperator = keyof LogicalExpression<ValidValueTypes>;

export interface NotExpression<T> {
  $not: ExpressionWithBooleanReturn<T>;
}

export type DefaultExpressionType<T = string> = Record<
  T extends string ? T : keyof T,
  ValidValueTypes
>;

export type Expression<
  T extends DefaultExpressionType<T> = DefaultExpressionType,
> = ExpressionWithBooleanReturn<T> | LiteralExpression | ArrayExpression;
