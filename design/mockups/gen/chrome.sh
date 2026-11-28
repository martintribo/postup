# Sourced by the gen/*shots*.sh scripts: cd to the mockups dir and find a Chrome. No machine paths assumed.
# Chrome: $CHROME, else google-chrome/chromium on PATH, else the newest Playwright-downloaded Chromium.
cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 1
if [ -z "$CHROME" ]; then
  for c in google-chrome google-chrome-stable chromium chromium-browser; do command -v "$c" >/dev/null && { CHROME=$(command -v "$c"); break; }; done
fi
if [ -z "$CHROME" ]; then
  CHROME=$(ls -d "${PLAYWRIGHT_BROWSERS_PATH:-$HOME/.cache/ms-playwright}"/chromium-*/chrome-linux*/chrome 2>/dev/null | sort -V | tail -1)
fi
[ -x "$CHROME" ] || { echo "gen/chrome.sh: no Chrome found; set CHROME=/path/to/chrome" >&2; exit 1; }
