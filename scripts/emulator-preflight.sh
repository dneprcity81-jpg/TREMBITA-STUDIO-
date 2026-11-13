#!/usr/bin/env bash
set -euo pipefail

# Check after the system image has been downloaded. A failed emulator process
# otherwise makes the action wait ten minutes for a device that cannot boot.
available_kb=$(df -Pk "$HOME/.android" | awk 'NR == 2 { print $4 }')
required_kb=$((8 * 1024 * 1024))
if (( available_kb < required_kb )); then
  echo "Not enough runner disk space for Android userdata: ${available_kb} KiB available; ${required_kb} KiB required."
  df -h "$HOME/.android"
  exit 1
fi
