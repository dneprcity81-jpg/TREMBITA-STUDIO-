#!/usr/bin/env bash
set -euo pipefail

# The app has no Play Services dependency. Stop optional background setup jobs
# in this disposable emulator before measuring WebView and native storage.
for package_name in com.google.android.googlequicksearchbox com.google.android.gms com.android.vending; do
  adb shell pm disable-user --user 0 "$package_name" || true
done

adb install -r artifacts/TREMBITA-Studio-1.0.0-debug.apk
adb install -r -t artifacts/TREMBITA-Studio-androidTest.apk
adb logcat -c
adb shell am instrument -w com.trembita.studio.test/androidx.test.runner.AndroidJUnitRunner | tee artifacts/android-instrumentation.txt
adb logcat -d > artifacts/android-logcat.txt
adb pull /sdcard/Android/data/com.trembita.studio/files/smoke.png artifacts/android-smoke.png
grep -q 'OK (1 test)' artifacts/android-instrumentation.txt
if grep -Eq 'FAILURES|INSTRUMENTATION_FAILED|Process crashed' artifacts/android-instrumentation.txt; then
  exit 1
fi
