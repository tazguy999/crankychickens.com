// `node --test scripts/ledger-tests/` works on Node 18 and 20 (they search the folder for *.test.mjs).
// Node 21 and later treat the folder as a module to run instead, and land here. This file loads every test file.
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
(async () => {
  for (const f of fs.readdirSync(__dirname).filter(n => n.endsWith('.test.mjs')).sort()) {
    await import(pathToFileURL(path.join(__dirname, f)).href);
  }
})();
