// Loads the Apps Script files into one node:vm context, in the same order the
// bundle joins them, so the tests run the exact code people paste into Apps
// Script. The context gets only JavaScript's built-ins plus whatever fakes the
// test passes in, so anything Apps Script lacks (require, process, setTimeout...)
// fails in the tests too.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..", "..");
const GS_DIR = path.join(ROOT, "apps-script");
const GS_ORDER = [
  "Config.gs",
  "Questionnaire.gs",
  "SundialLayout.gs",
  "Match.gs",
  "Profile.gs",
  "Highlights.gs",
  "PracticeData.gs",
  "Code.gs",
];
const BUNDLE_PATH = path.join(ROOT, "paste-into-apps-script", "ProfileBuilder.gs");

// A console that keeps what the code logs instead of printing it, so test output stays readable.
function quietConsole() {
  const logged = { log: [], error: [], warn: [], info: [] };
  return {
    logged,
    log: (...a) => logged.log.push(a.join(" ")),
    info: (...a) => logged.info.push(a.join(" ")),
    warn: (...a) => logged.warn.push(a.join(" ")),
    error: (...a) => logged.error.push(a.join(" ")),
  };
}

// Builds a context. options.globals: the fakes to put in it. options.bundle: load
// paste-into-apps-script/ProfileBuilder.gs instead of the separate .gs files.
function loadGs(options = {}) {
  const sandbox = Object.assign({}, options.globals || {});
  if (!sandbox.console) sandbox.console = quietConsole();
  const context = vm.createContext(sandbox);
  if (options.bundle) {
    vm.runInContext(fs.readFileSync(BUNDLE_PATH, "utf8"), context, { filename: "ProfileBuilder.gs" });
  } else {
    for (const name of GS_ORDER) {
      const file = path.join(GS_DIR, name);
      if (!fs.existsSync(file)) continue;
      vm.runInContext(fs.readFileSync(file, "utf8"), context, { filename: name });
    }
  }
  return context;
}

// Values made inside the context have the context's own prototypes, so compare
// them after a JSON round trip.
function plain(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

module.exports = { loadGs, plain, quietConsole, GS_ORDER, GS_DIR, BUNDLE_PATH, ROOT };
