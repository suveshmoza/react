'use strict';

// Run with Node from any directory. See BRANCH_PERFORMANCE.md for the fixture commands.
const assert = require('node:assert/strict');
const {readFileSync, writeFileSync} = require('node:fs');
const {join} = require('node:path');

const dir = __dirname;
const dataFile = join(dir, 'results.json');
const files = [
  'scenarios-chromium',
  'scenarios-firefox',
  'updates-chromium',
  'updates-firefox',
  'replay-inputs-chromium',
  'size-chromium',
];
const ids = {
  stable: '19.3.1',
  base: 'b4365660b1eae24eb62c930550b6618df85cad62',
  fork: 'de4c4629ed418b43d60f1f53776d80712f8ded9a',
};

// Import only measurements. Fixture files also contain absolute checkout paths.
function importResults(folder) {
  const data = {ids};
  files.forEach(key => {
    const result = JSON.parse(readFileSync(join(folder, key + '.json')));
    assert.equal(result.script + '-' + result.browser, key);
    result.builds.forEach(({name, commit}) => {
      assert.equal(commit, name.startsWith('stable') ? null : ids[name]);
    });
    data[key] = result.runs;
  });
  return data;
}

const folder = process.argv[2];
const data = folder
  ? importResults(folder)
  : JSON.parse(readFileSync(dataFile));
assert.deepEqual(data.ids, ids);

const groups = {
  scenarios: ['stable', 'base', 'fork'],
  updates: ['stable', 'base', 'fork', 'stable again'],
  replay: ['base', 'fork'],
  size: ['stable', 'base', 'fork'],
};
const rounds = {scenarios: 9, updates: 9, replay: 5, size: 1};
files.forEach(key => {
  const type = key.split('-')[0];
  assert.equal(
    Object.keys(data[key]).length,
    {scenarios: 15, updates: 7, replay: 6, size: 8}[type],
    key
  );
  Object.entries(data[key]).forEach(([label, series]) => {
    assert.deepEqual(Object.keys(series), groups[type]);
    if (label === 'browser') {
      assert.equal(new Set(Object.values(series).flat()).size, 1);
      return;
    }
    Object.values(series).forEach(values => {
      assert.equal(values.length, rounds[type], label);
      assert.ok(
        values.every(n => Number.isFinite(n) && n > 0),
        label
      );
    });
  });
});

const median = values => [...values].sort((a, b) => a - b)[values.length >> 1];
const pct = (value, reference) => {
  const diff = (100 * (value / reference - 1)).toFixed(1);
  return +diff === 0 ? '0.0%' : (+diff > 0 ? '+' : '') + diff + '%';
};
const number = n => n.toLocaleString('en-US');
const time = n => n.toFixed(n < 0.1 ? 4 : n < 1 ? 3 : 2);

const palette = dark =>
  dark
    ? ['#0d1726', '#f1f6fd', '#adc0d4', '#24344a', '#5de3c2']
    : ['#f5f8fc', '#12243a', '#455c75', '#dfe7f0', '#007662'];

// Group the initial fields by role. Development and profiling can add more.
function drawFiber() {
  const rows = [
    ['Identity', 'tag', 'key', 'elementType', 'index'],
    ['Tree links', 'return', 'child', 'sibling', 'alternate'],
    ['Data', 'stateNode', 'memoizedProps', 'memoizedState'],
    ['Work', 'mode', 'flags', 'subtreeFlags', 'lanes', 'childLanes'],
  ];
  const source = readFileSync(
    join(dir, '../packages/react-reconciler/src/ReactFiber.js'),
    'utf8'
  );
  const literal = source.split('const fiber: Fiber = {')[1].split('};')[0];
  const keys = [...literal.matchAll(/^ {4}(\w+)[:,]/gm)].map(match => match[1]);
  assert.deepEqual(keys.sort(), rows.flatMap(row => row.slice(1)).sort());

  [false, true].forEach(dark => {
    const [bg, fg, muted, rule, accent] = palette(dark);
    const svg = [
      '<svg xmlns="http://www.w3.org/2000/svg" width="880" height="364" viewBox="0 0 880 364" role="img" aria-labelledby="title desc">',
      '<title id="title">The initial Fiber layout</title>',
      '<desc id="desc">16 fields grouped by role. Optional values that cannot fit inline use a WeakMap keyed by the Fiber.</desc>',
      `<rect width="880" height="364" rx="16" fill="${bg}"/>`,
      `<g font-family="system-ui, sans-serif" fill="${fg}">`,
      '<text x="30" y="43" font-size="25" font-weight="700">The 16 fields of a new Fiber</text>',
      `<text x="850" y="41" font-size="15" fill="${muted}" text-anchor="end">Grouped by role</text>`,
    ];
    rows.forEach(([group, ...fields], i) => {
      const y = 90 + i * 52;
      svg.push(
        `<text x="30" y="${y + 6}" font-size="17" font-weight="600">${group}</text>`
      );
      let x = 156;
      fields.forEach(key => {
        const width = key.length * 10 + 36;
        svg.push(
          `<rect x="${x}" y="${y - 19}" width="${width}" height="38" rx="7" fill="${rule}"/>`
        );
        svg.push(
          `<text x="${x + width / 2}" y="${y + 5}" font-size="16" font-family="monospace" text-anchor="middle">${key}</text>`
        );
        x += width + 10;
      });
    });
    svg.push(`<path d="M30 286H850" stroke="${rule}"/>`);
    svg.push(
      `<text x="30" y="329" font-size="17" font-weight="650" fill="${accent}">WeakMap</text>`
    );
    svg.push(
      '<text x="156" y="329" font-size="16">Resolved type, ref, queue and dependencies when they need extra storage</text>'
    );
    svg.push('</g></svg>', '');
    writeFileSync(
      join(dir, 'fiber-' + (dark ? 'dark' : 'light') + '.svg'),
      svg.join('\n')
    );
  });
}
drawFiber();

// A bar starts at zero. Both panels in each figure use the same scale.
const labels = {
  stable: 'React ' + ids.stable,
  base: 'sebmck',
  fork: 'suveshmoza',
};
function bars(file, title, note, panels, format) {
  const max = Math.max(
    ...panels.flatMap(([, runs]) => Object.values(runs).map(median))
  );
  const count = Object.keys(panels[0][1]).length;
  const height = 174 + count * 46;
  [false, true].forEach(dark => {
    const [bg, fg, muted, rule, accent] = palette(dark);
    const colors = {
      stable: dark ? '#92a7c3' : '#647e9f',
      base: dark ? '#b7a3ff' : '#8061cc',
      fork: accent,
    };
    const svg = [
      '<svg xmlns="http://www.w3.org/2000/svg" width="880" height="' +
        height +
        '" viewBox="0 0 880 ' +
        height +
        '" role="img" aria-labelledby="title desc">',
      '<title id="title">' +
        title +
        '</title><desc id="desc">' +
        note +
        '</desc>',
      '<rect width="880" height="' + height + '" rx="16" fill="' + bg + '"/>',
      '<g font-family="system-ui, sans-serif" fill="' +
        fg +
        '" style="font-variant-numeric:tabular-nums">',
    ];
    function text(x, y, s, size, weight = 500, color = fg, anchor = 'start') {
      svg.push(
        `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}">${s}</text>`
      );
    }
    text(30, 43, title, 25, 700);
    text(
      850,
      41,
      `${labels.base} · ${ids.base.slice(0, 10)}    /    ${labels.fork} · ${ids.fork.slice(0, 10)}`,
      14,
      600,
      muted,
      'end'
    );
    text(30, 71, note, 16, 450, muted);
    svg.push(`<path d="M30 93H850 M440 112V${height - 26}" stroke="${rule}"/>`);
    panels.forEach(([label, runs], i) => {
      const x = 30 + 426 * i;
      text(x, 130, label, 19, 650);
      Object.entries(runs).forEach(([name, values], j) => {
        const y = 162 + 46 * j;
        const value = median(values);
        const width = ((value / max) * 179).toFixed(2);
        text(
          x,
          y + 6,
          labels[name],
          16,
          name === 'fork' ? 700 : 500,
          name === 'fork' ? accent : fg
        );
        svg.push(
          `<rect x="${x + 119}" y="${y - 8}" width="179" height="16" rx="4" fill="${rule}"/>`
        );
        svg.push(
          `<rect x="${x + 119}" y="${y - 8}" width="${width}" height="16" rx="4" fill="${colors[name]}"/>`
        );
        text(
          x + 393,
          y + 6,
          format(value),
          17,
          650,
          name === 'fork' ? accent : fg,
          'end'
        );
      });
    });
    svg.push('</g></svg>', '');
    writeFileSync(
      join(dir, file + '-' + (dark ? 'dark' : 'light') + '.svg'),
      svg.join('\n')
    );
  });
}

function newProps(browser) {
  const {stable, base, fork} =
    data['updates-' + browser]['10,000 rows get new props'];
  return {stable, base, fork};
}

bars(
  'rows',
  'New props for 10,000 rows',
  'Median milliseconds per update  ·  9 rounds  ·  Shorter is better',
  [
    ['Chromium', newProps('chromium')],
    ['Firefox', newProps('firefox')],
  ],
  time
);

const replay = data['replay-inputs-chromium'];
const sizes = data['size-chromium'];
const page = data['scenarios-chromium'];
bars(
  'filter',
  'Filtering 1,000 items',
  'Chromium  ·  Median milliseconds over 9 rounds  ·  Shorter is better',
  [
    ['DOM updated', page['Filter 1,000 items, done']],
    ['Through the next frame', page['Filter 1,000 items, painted']],
  ],
  time
);
bars(
  'bundle',
  'Production bundle size',
  'Rolldown  ·  Minified and gzipped bytes  ·  Smaller is better',
  [
    ['createRoot', sizes['bytes, minified and gzipped, Rolldown']],
    [
      'hydrateRoot',
      sizes['bytes with hydrateRoot, minified and gzipped, Rolldown'],
    ],
  ],
  number
);
bars(
  'replay',
  'Restoring a form during hydration',
  'Chromium  ·  Median milliseconds over 5 rounds  ·  Shorter is better',
  [
    ['500 fields', replay['Hydrate and replay 500 fields']],
    ['1,000 fields', replay['Hydrate and replay 1000 fields']],
  ],
  time
);

const report = join(dir, '../BRANCH_PERFORMANCE.md');
let markdown = readFileSync(report, 'utf8');
function table(id, header, rows) {
  const start = '<!-- ' + id + ' -->';
  const end = '<!-- /' + id + ' -->';
  const a = markdown.indexOf(start);
  const b = markdown.indexOf(end);
  assert.ok(a >= 0 && b > a, id);
  const lines = [
    header,
    header.map((_, i) => (i ? '---:' : '---')),
    ...rows,
  ].map(row => '| ' + row.join(' | ') + ' |');
  markdown =
    markdown.slice(0, a + start.length) +
    '\n\n' +
    lines.join('\n') +
    '\n\n' +
    markdown.slice(b);
}
files.forEach(key => {
  const [type] = key.split('-');
  const hasStable = type !== 'replay';
  const format = type === 'size' ? number : time;
  const rows = [];
  Object.entries(data[key]).forEach(([label, runs]) => {
    if (label === 'browser') return;
    const b = median(runs.base);
    const f = median(runs.fork);
    const name = label
      .replace(', minified and gzipped', '')
      .replace(
        'bytes with a library that uses require',
        'Library using require'
      )
      .replace('bytes with most features', 'Most features')
      .replace('bytes with hydrateRoot', 'hydrateRoot')
      .replace('bytes', 'createRoot')
      .replace('1000 fields', '1,000 fields');
    const row = [name];
    if (hasStable) row.push(format(median(runs.stable)));
    row.push(format(b), format(f));
    if (hasStable) row.push(pct(f, median(runs.stable)));
    row.push(pct(f, b));
    if (type === 'updates') row.push(format(median(runs['stable again'])));
    rows.push(row);
  });
  const header = [type === 'size' ? 'Bundle (bytes)' : 'Workload (ms)'];
  if (hasStable) header.push('19.3.1');
  header.push(labels.base, labels.fork);
  if (hasStable) header.push('vs 19.3.1');
  header.push('vs ' + labels.base);
  if (type === 'updates') header.push('19.3.1 rerun');
  table(key, header, rows);
});
if (folder) writeFileSync(dataFile, JSON.stringify(data, null, 2) + '\n');
writeFileSync(report, markdown);
