// Says where two sets of recorded flights first differ, or nothing if they match.
export function differences(expected, got) {
  for (const name of Object.keys(expected)) {
    const a = expected[name], b = got[name] ?? [];
    for (let i = 0; i < Math.max(a.length, b.length); i++)
      if (!a[i] || !b[i] || a[i].some((v, k) => Math.abs(v - b[i][k]) > .011)) return `${name}, sample ${i}: expected ${a[i]} got ${b[i]}`;
  }
  return '';
}
