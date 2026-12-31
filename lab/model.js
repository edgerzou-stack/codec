function evaluate(x, qp, lambda, p) {
  const delta = 2 ** ((qp - 4) / 6);
  const base = Math.floor(Math.abs(x) / delta);
  const rows = [...new Set([0, base, base + 1])].map(m => {
    const level = Math.sign(x || 1) * m || 0;
    const d = (x - level * delta) ** 2;
    const r = m ? -Math.log2(p) + 2 + Math.floor(Math.log2(m)) : -Math.log2(1-p);
    return {level, d, r, j:d + lambda * r};
  });
  return {x, delta, rows, best: rows.reduce((a,b) => a.j <= b.j ? a : b)};
}
function pipeline(data, tick) {
  return Array.from({length:4}, (_, i) => data[tick - i - 1]);
}
if (typeof module !== 'undefined') module.exports = {evaluate, pipeline};
