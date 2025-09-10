
const fs = require('fs');

function bigintAbs(x) { return x < 0n ? -x : x; }
function gcdBig(a, b) {
  a = bigintAbs(a); b = bigintAbs(b);
  while (b !== 0n) {
    const r = a % b;
    a = b; b = r;
  }
  return a;
}

class Fraction {
  constructor(num = 0n, den = 1n) {
    if (den === 0n) throw new Error('zero denominator');
    if (den < 0n) { num = -num; den = -den; }
    const g = gcdBig(num, den);
    this.n = num / g;
    this.d = den / g;
  }
  add(other) {
    const n = this.n * other.d + other.n * this.d;
    const d = this.d * other.d;
    return new Fraction(n, d);
  }
  mul(other) {
    return new Fraction(this.n * other.n, this.d * other.d);
  }
  div(other) {
    if (other.n === 0n) throw new Error('division by zero fraction');
    return new Fraction(this.n * other.d, this.d * other.n);
  }
  mulBigInt(b) {
    return new Fraction(this.n * b, this.d);
  }
  toString() {
    if (this.d === 1n) return this.n.toString();
    if (this.n % this.d === 0n) return (this.n / this.d).toString();
    return this.n.toString() + '/' + this.d.toString();
  }
  toIntegerIfExact() {
    if (this.d === 1n) return this.n;
    if (this.n % this.d === 0n) return this.n / this.d;
    throw new Error('Result not an integer: ' + this.toString());
  }
}

function charDigit(ch) {
  if (ch >= '0' && ch <= '9') return BigInt(ch.charCodeAt(0) - 48);
  const c = ch.toLowerCase();
  if (c >= 'a' && c <= 'z') return BigInt(c.charCodeAt(0) - 97 + 10);
  throw new Error('invalid digit char: ' + ch);
}

function parseBigIntInBase(valueStr, baseStr) {
  const base = BigInt(parseInt(baseStr, 10));
  let acc = 0n;
  for (let ch of valueStr) {
    const d = charDigit(ch);
    if (d >= base) throw new Error(`digit ${ch} >= base ${base}`);
    acc = acc * base + d;
  }
  return acc;
}

function computeConstantFromJSON(data) {
  const keysObj = data['keys'] || {};
  const k = Number(keysObj['k']);
  if (!k || k <= 0) throw new Error('Invalid or missing keys.k in JSON');

  const pts = [];
  for (const key of Object.keys(data)) {
    if (key === 'keys') continue;
    if (!/^\d+$/.test(key)) continue;
    const entry = data[key];
    if (!entry || typeof entry.base === 'undefined' || typeof entry.value === 'undefined') continue;
    const x = BigInt(parseInt(key, 10));
    const y = parseBigIntInBase(entry.value, entry.base);
    pts.push({ x, y });
  }

  if (pts.length < k) throw new Error(`Not enough points provided: need ${k}, have ${pts.length}`);
  pts.sort((a,b) => (a.x < b.x ? -1 : (a.x > b.x ? 1 : 0)));
  const sel = pts.slice(0, k);

  for (const p of sel) {
    if (p.x === 0n) return p.y;
  }

  let P = 1n;
  for (const p of sel) P *= p.x;
  const sign = ((k - 1) % 2 === 0) ? 1n : -1n;

  let total = new Fraction(0n, 1n);

  for (let i = 0; i < k; ++i) {
    const xi = sel[i].x;
    const yi = sel[i].y;
    const numer = sign * (P / xi);
    let denom = 1n;
    for (let j = 0; j < k; ++j) {
      if (j === i) continue;
      denom *= (xi - sel[j].x);
    }
    const Li = new Fraction(numer, denom);
    const term = Li.mulBigInt(yi);
    total = total.add(term);
  }

  return total.toIntegerIfExact();
}

// --- main driver: accept multiple input files ---
if (process.argv.length < 3) {
  console.error('Usage: node solve.js <input1.json> [input2.json ...]');
  process.exit(1);
}

const files = process.argv.slice(2);
for (const f of files) {
  try {
    const txt = fs.readFileSync(f, 'utf8');
    const data = JSON.parse(txt);
    const c = computeConstantFromJSON(data);
    console.log(`${f}: ${c.toString()}`);
  } catch (err) {
    console.error(`${f}: ERROR -> ${err.message}`);
  }
}
