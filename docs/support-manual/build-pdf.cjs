/*
  Builds the support manual PDF from manual.html, with Google Chrome or Microsoft Edge (headless).
    node docs/support-manual/build-pdf.cjs
  Writes docs/support-manual/SmartCo-Support-Manual.pdf. Set BROWSER=<path to the browser> if
  neither is found where they usually are. Each browser found is tried in turn until one works.
*/
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const here = __dirname;
const source = path.join(here, 'manual.html');
const output = path.join(here, 'SmartCo-Support-Manual.pdf');

const browsers = [
  process.env.BROWSER,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/microsoft-edge',
].filter((p) => p && fs.existsSync(p));
if (!browsers.length) {
  console.error('No Chrome or Edge found. Set BROWSER to its path and try again.');
  process.exit(1);
}

const print = (browser) => {
  // a profile of its own, so an open browser window doesn't get in the way
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'smartco-manual-'));
  try {
    execFileSync(
      browser,
      [
        '--headless=new',
        '--disable-gpu',
        `--user-data-dir=${profile}`,
        '--no-pdf-header-footer',
        `--print-to-pdf=${output}`,
        pathToFileURL(source).href,
      ],
      { stdio: 'ignore', timeout: 120000 }
    );
  } catch {
    // tried below: the file is what counts
  } finally {
    try {
      fs.rmSync(profile, { recursive: true, force: true });
    } catch {
      // the browser may still hold a lock file for a moment: left for the system to clear
    }
  }
  return fs.existsSync(output);
};

fs.rmSync(output, { force: true });
const used = browsers.find(print);
if (!used) {
  console.error('The PDF was not written by any browser found.');
  process.exit(1);
}
console.log(
  `Written: ${output} (${Math.round(fs.statSync(output).size / 1024)} KB, ${path.basename(used)})`
);
