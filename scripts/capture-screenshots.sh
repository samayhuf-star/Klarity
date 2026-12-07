#!/bin/bash
# Simulator QA + App Store screenshots. QA only; not part of the app.
# Walks the UI with XCTest (taps), not simctl openurl. That openurl path
# froze the first run on the "Open in Klarity?" sheet.
set -euo pipefail
APP="$1"
ROOT="${GITHUB_WORKSPACE:-$(cd "$(dirname "$0")/.." && pwd)}"
OUT="$ROOT/screenshots-out"
IOS="$ROOT/ios"
mkdir -p "$OUT"
BID=com.samayhuf.klarity

# Attach a UI test target to the Expo-generated Xcode project (once).
mkdir -p "$IOS/KlarityUITests"
cp -f "$ROOT/scripts/KlarityUITests/KlarityUITests.swift" "$IOS/KlarityUITests/KlarityUITests.swift"
if ! ruby -e 'require "xcodeproj"' 2>/dev/null; then
  gem install xcodeproj --no-document
fi
ruby "$ROOT/scripts/add-ui-test-target.rb" "$IOS/Klarity.xcodeproj"

RT=$(xcrun simctl list runtimes -j | python3 -c "import json,sys;r=[x for x in json.load(sys.stdin)['runtimes'] if x['platform']=='iOS' and x['isAvailable']];print(r[-1]['identifier'])")
echo "runtime $RT"
xcrun simctl list devicetypes | grep -iE "iphone|ipad" || true
pick() { xcrun simctl list devicetypes -j | python3 -c "import json,sys;n=sys.argv[1:];d={x['name']:x['identifier'] for x in json.load(sys.stdin)['devicetypes']};print(next((d[k] for k in n if k in d),''))" "$@"; }
SIZES="69:$(pick 'iPhone 17 Pro Max' 'iPhone 16 Pro Max') 65:$(pick 'iPhone 11 Pro Max' 'iPhone XS Max') se:$(pick 'iPhone SE (3rd generation)' 'iPhone SE (2nd generation)' 'iPhone 16e' 'iPhone 17e') ipad:$(pick 'iPad Air 11-inch (M3)' 'iPad Air 11-inch (M4)' 'iPad Air 11-inch (M2)' 'iPad (A16)' 'iPad Pro 11-inch (M4)')"
echo "$SIZES"
for pair in $SIZES; do
  tag="${pair%%:*}"; dt="${pair#*:}"
  if [ -z "$dt" ]; then
    echo "no devicetype for $tag"
    exit 1
  fi
done

WS="$(ls -d "$IOS"/*.xcworkspace | head -1)"
DD="$ROOT/ios-build"

for pair in $SIZES; do
  tag="${pair%%:*}"; dt="${pair#*:}"
  echo "=== $tag $dt ==="
  export TAG="$tag" DT="$dt"
  # Reuse an existing device if a previous attempt left one behind.
  U=$(xcrun simctl list devices -j | python3 -c "import json,sys,os;tag=os.environ['TAG'];dt=os.environ['DT'];d=json.load(sys.stdin)
for devs in d['devices'].values():
  for x in devs:
    if x.get('name')=='klarity-'+tag and x.get('deviceTypeIdentifier')==dt:
      print(x['udid']); raise SystemExit
") || true
  if [ -z "${U:-}" ]; then
    U=$(xcrun simctl create "klarity-$tag" "$dt" "$RT")
  fi
  xcrun simctl boot "$U" || true
  xcrun simctl bootstatus "$U" -b
  xcrun simctl status_bar "$U" override --time 9:41 --batteryState charged --batteryLevel 100 --wifiBars 3 --cellularBars 4 || true
  # Prefer the already-built Release .app when present.
  if [ -n "$APP" ] && [ -d "$APP" ]; then
    xcrun simctl install "$U" "$APP" || true
  fi
  xcrun simctl privacy "$U" revoke notifications "$BID" || true
  set +e
  xcodebuild test \
    -workspace "$WS" \
    -scheme Klarity \
    -destination "platform=iOS Simulator,id=$U" \
    -derivedDataPath "$DD" \
    -only-testing:KlarityUITests/KlarityUITests/testWalk \
    CODE_SIGNING_ALLOWED=YES \
    CODE_SIGN_IDENTITY=- \
    CODE_SIGNING_REQUIRED=NO \
    SHOT_DIR="$OUT" \
    SHOT_PREFIX="$tag-" \
    TEST_RUNNER_SHOT_DIR="$OUT" \
    TEST_RUNNER_SHOT_PREFIX="$tag-" \
    | tee "$OUT/$tag-xcodebuild.log" | tail -n 80
  xc=$?
  set -e
  if [ "$xc" -ne 0 ]; then
    echo "UI test failed for $tag (exit $xc)"
    ls -la "$OUT" || true
    exit 1
  fi

  xcrun simctl spawn "$U" log show --last 3m --predicate 'process == "Klarity"' --style compact 2>/dev/null | grep -iE "crash|fatal|exception" | head -20 > "$OUT/$tag-crashgrep.txt" || true
  ls ~/Library/Logs/DiagnosticReports 2>/dev/null | grep -i klarity > "$OUT/$tag-crashreports.txt" || true
  xcrun simctl shutdown "$U" || true
done

ls -la "$OUT"
python3 "$ROOT/scripts/check-unique-shots.py" "$OUT"
