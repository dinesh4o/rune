import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendCalculatorToken,
  evaluateExpression,
  formatExpressionTokens,
  hasOperator,
  normalizeKeyboardKey,
} from './calculator';

test('appendCalculatorToken handles digits, decimals, operators, and backspace', () => {
  let expr = '0';
  expr = appendCalculatorToken(expr, '8');
  expr = appendCalculatorToken(expr, '8');
  assert.equal(expr, '88');

  expr = appendCalculatorToken(expr, '.');
  expr = appendCalculatorToken(expr, '5');
  expr = appendCalculatorToken(expr, '.'); // duplicate decimal blocked
  expr = appendCalculatorToken(expr, '2');
  expr = appendCalculatorToken(expr, '9'); // capped to 2 decimal places
  assert.equal(expr, '88.52');

  expr = appendCalculatorToken(expr, '+');
  expr = appendCalculatorToken(expr, '×'); // replaces operator cleanly
  assert.equal(expr, '88.52×');

  expr = appendCalculatorToken(expr, 'BACKSPACE');
  assert.equal(expr, '88.52');
  assert.equal(appendCalculatorToken('7', 'BACKSPACE'), '0');
});

test('evaluateExpression respects operator precedence and handles incomplete/zero cases', () => {
  assert.equal(evaluateExpression('0'), 0);
  assert.equal(evaluateExpression('88'), 88);
  assert.equal(evaluateExpression('20+5×4'), 40);
  assert.equal(evaluateExpression('100÷4-5.5'), 19.5);
  assert.equal(evaluateExpression('50+'), 50);
  assert.equal(evaluateExpression('50÷0'), 0);
  assert.equal(evaluateExpression('12-99'), 0); // clamped non-negative for expense/income amounts
  assert.equal(evaluateExpression('19.99+4.51'), 24.5);
});

test('helpers normalize keys and format expression preview', () => {
  assert.equal(normalizeKeyboardKey('*'), '×');
  assert.equal(normalizeKeyboardKey('/'), '÷');
  assert.equal(normalizeKeyboardKey('Backspace'), 'BACKSPACE');
  assert.equal(normalizeKeyboardKey('a'), null);
  assert.equal(hasOperator('12+5'), true);
  assert.equal(hasOperator('125'), false);
  assert.equal(formatExpressionTokens('12+5×2'), '12 + 5 × 2');
});
