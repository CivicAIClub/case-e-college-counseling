// A first smoke test: checks that the project is wired up the way the spec asks,
// so a broken checkout fails fast with a plain-English message.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");

test("package.json runs every test file with Node's own test runner and has no dependencies", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  assert.strictEqual(pkg.scripts.test, 'node --test "test/**/*.test.js"');
  assert.ok(pkg.scripts.bundle, "package.json needs a bundle script");
  assert.ok(pkg.scripts.demo, "package.json needs a demo script");
  assert.strictEqual(pkg.dependencies, undefined, "The project must not add dependencies.");
  assert.strictEqual(pkg.devDependencies, undefined, "The project must not add dependencies.");
});

test("the spec and the decisions log are in docs/", () => {
  assert.ok(fs.existsSync(path.join(root, "docs", "spec.md")), "docs/spec.md is missing");
  assert.ok(fs.existsSync(path.join(root, "docs", "decisions.md")), "docs/decisions.md is missing");
});

test("the Node version is 22 or newer", () => {
  const major = Number(process.versions.node.split(".")[0]);
  assert.ok(major >= 22, "Node 22 or newer is needed; install the LTS from nodejs.org.");
});
