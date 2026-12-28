// Writes a track as a file for src/data/tracks/.
const value = v => Array.isArray(v) ? `[${v.map(value).join(', ')}]` : typeof v == 'string' ? `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'` : String(v);
const object = o => `{${Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}: ${value(v)}`).join(', ')}}`;

export const trackSource = t => `// Made with tools/editor. List it in index.js to add it to the game.
export default {
  id: ${value(t.id)}, kind: ${value(t.kind)}, name: ${value(t.name)},${t.section ? ` section: ${value(t.section)},` : ''}
${t.par ? `  par: ${t.par}, // seconds the time bonus counts down from\n` : ''}${t.medals ? `  medals: ${object(t.medals)}, // points\n` : ''}  gates: [
${t.gates.map(g => `    ${object(g)},`).join('\n')}
  ],
};
`;
