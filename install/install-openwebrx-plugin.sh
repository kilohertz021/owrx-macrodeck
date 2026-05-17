#!/usr/bin/env bash
set -euo pipefail

PLUGIN_SRC="macrodeck.js"
PLUGIN_DIR="/usr/lib/python3/dist-packages/htdocs/plugins/receiver/macrodeck"
PLUGIN_DST="${PLUGIN_DIR}/macrodeck.js"

if [[ ! -f "$PLUGIN_SRC" ]]; then
  echo "ERROR: macrodeck.js not found."
  echo "Run this script from the repository root directory."
  exit 1
fi

echo "Installing OpenWebRX+ MacroDeck plugin..."

sudo mkdir -p "$PLUGIN_DIR"
sudo cp "$PLUGIN_SRC" "$PLUGIN_DST"

echo
echo "Plugin file installed to:"
echo "$PLUGIN_DST"
echo
echo "Next step:"
echo "Add the loader snippet from install/init-snippet.js to:"
echo "/usr/lib/python3/dist-packages/htdocs/plugins/receiver/init.js"
echo
echo "Then restart OpenWebRX+:"
echo "sudo systemctl restart openwebrx"
echo
echo "Enable MacroDeck in your browser with:"
echo "?macrodeck=1"
