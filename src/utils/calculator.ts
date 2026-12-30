export type CalcOperator = '+' | '-' | '×' | '÷';

const OPERATORS = new Set<string>(['+', '-', '×', '÷']);
const MAX_DIGITS_PER_NUMBER = 9;

export function isOperator(ch: string): ch is CalcOperator {
  return OPERATORS.has(ch);
}

export function normalizeKeyboardKey(key: string): string | null {
  if (/^[0-9]$/.test(key)) return key;
  if (key === '.') return '.';
  if (key === '+') return '+';
  if (key === '-') return '-';
  if (key === '*' || key === 'x' || key === 'X') return '×';
  if (key === '/') return '÷';
  if (key === 'Backspace') return 'BACKSPACE';
  if (key === 'Delete' || key === 'Escape') return 'CLEAR';
  return null;
}

export function getLastNumberSegment(expr: string): string {
  const parts = expr.split(/[+\-×÷]/);
  return parts[parts.length - 1] ?? '';
}

export function appendCalculatorToken(current: string, token: string): string {
  if (token === 'CLEAR') return '0';
  if (token === 'BACKSPACE') {
    if (current.length <= 1) return '0';
    const next = current.slice(0, -1);
    return next === '' ? '0' : next;
  }

  if (isOperator(token)) {
    if (!current || current === '0') {
      return current || '0';
    }
    const last = current.slice(-1);
    if (isOperator(last)) {
      return current.slice(0, -1) + token;
    }
    if (last === '.') {
      return current.slice(0, -1) + token;
    }
    return current + token;
  }

  if (token === '.') {
    const lastSeg = getLastNumberSegment(current);
    if (lastSeg.includes('.')) return current;
    if (lastSeg === '') return current + '0.';
    return current + '.';
  }

  if (/^[0-9]$/.test(token)) {
    const lastSeg = getLastNumberSegment(current);
    const digitCount = lastSeg.replace('.', '').length;
    if (digitCount >= MAX_DIGITS_PER_NUMBER) return current;
    if (lastSeg.includes('.')) {
      const decimals = lastSeg.split('.')[1] ?? '';
      if (decimals.length >= 2) return current;
    }
    if (current === '0') {
      return token;
    }
    if (lastSeg === '0' && token === '0') {
      return current;
    }
    if (lastSeg === '0') {
      return current.slice(0, -1) + token;
    }
    return current + token;
  }

  return current;
}

export function hasOperator(expr: string): boolean {
  return /[+\-×÷]/.test(expr);
}

/**
 * Safe, zero-eval arithmetic parser honoring standard operator precedence (×/÷ before +/-).
 * Trailing incomplete operators are ignored cleanly so live preview stays smooth while typing.
 */
export function evaluateExpression(expr: string): number {
  const cleaned = expr.trim().replace(/[+\-×÷.]+$/g, '');
  if (!cleaned) return 0;

  const tokens: string[] = [];
  let numBuf = '';
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (isOperator(ch)) {
      if (numBuf) {
        tokens.push(numBuf);
        numBuf = '';
      }
      tokens.push(ch);
    } else if (/^[0-9.]$/.test(ch)) {
      numBuf += ch;
    }
  }
  if (numBuf) tokens.push(numBuf);
  if (tokens.length === 0) return 0;

  // Pass 1: × and ÷
  const reduced: Array<number | CalcOperator> = [];
  let i = 0;
  while (i < tokens.length) {
    const tok = tokens[i];
    if (tok === '×' || tok === '÷') {
      const prev = reduced.pop();
      const nextRaw = tokens[i + 1];
      const a = typeof prev === 'number' ? prev : 0;
      const b = nextRaw !== undefined ? Number(nextRaw) : 1;
      if (!Number.isFinite(b)) {
        reduced.push(a);
      } else if (tok === '÷') {
        reduced.push(b === 0 ? 0 : a / b);
      } else {
        reduced.push(a * b);
      }
      i += 2;
    } else if (tok === '+' || tok === '-') {
      reduced.push(tok);
      i += 1;
    } else {
      const val = Number(tok);
      reduced.push(Number.isFinite(val) ? val : 0);
      i += 1;
    }
  }

  // Pass 2: + and -
  let total = typeof reduced[0] === 'number' ? reduced[0] : 0;
  for (let j = 1; j < reduced.length; j += 2) {
    const op = reduced[j];
    const rhs = reduced[j + 1];
    const b = typeof rhs === 'number' ? rhs : 0;
    if (op === '+') total += b;
    else if (op === '-') total -= b;
  }

  if (!Number.isFinite(total)) return 0;
  return Math.max(0, Math.round(total * 100) / 100);
}

export function formatExpressionTokens(expr: string): string {
  return expr
    .replace(/\+/g, ' + ')
    .replace(/-/g, ' − ')
    .replace(/×/g, ' × ')
    .replace(/÷/g, ' ÷ ')
    .replace(/\s+/g, ' ')
    .trim();
}
