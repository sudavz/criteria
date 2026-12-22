import {
  ArrayNode,
  BetweenNode,
  ComparisonNode,
  ContainsNode,
  EndsWithNode,
  FieldNode,
  InNode,
  IsNullNode,
  LiteralNode,
  LogicalNode,
  NotNode,
  StartsWithNode,
} from './ast.js';

export interface AstVisitor<T = void> {
  visitLiteralNode(literalNode: LiteralNode): T;
  visitNotNode(notNode: NotNode): T;
  visitComparisonNode(comparisonNode: ComparisonNode): T;
  visitContainsNode(node: ContainsNode): T;
  visitStartsWithNode(node: StartsWithNode): T;
  visitEndsWithNode(node: EndsWithNode): T;
  visitLogicalNode(logicalNode: LogicalNode): T;
  visitArrayNode(arrayNode: ArrayNode): T;
  visitInNode(inNode: InNode): T;
  visitFieldNode(fieldNode: FieldNode): T;
  visitIsNullNode(isNullNode: IsNullNode): T;
  visitBetweenNode(betweenNode: BetweenNode): T;
}
