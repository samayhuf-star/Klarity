#!/bin/bash
# Simulator QA + App Store screenshots. QA only; not part of the app.
set -uo pipefail
APP="$1"; OUT="$GITHUB_WORKSPACE/screenshots-out"; mkdir -p "$OUT"
BID=com.samayhuf.klarity
RT=$(xcrun simctl list runtimes -j | python3 -c "import json,sys;r=[x for x in json.load(sys.stdin)['runtimes'] if x['platform']=='iOS' and x['isAvailable']];print(r[-1]['identifier'])")
echo "runtime $RT"
xcrun simctl list devicetypes | grep -iE "iphone|ipad"
pick() { xcrun simctl list devicetypes -j | python3 -c "import json,sys;n=sys.argv[1:];d={x['name']:x['identifier'] for x in json.load(sys.stdin)['devicetypes']};print(next((d[k] for k in n if k in d),''))" "$@"; }
SIZES="69:$(pick 'iPhone 17 Pro Max' 'iPhone 16 Pro Max') 65:$(pick 'iPhone 11 Pro Max' 'iPhone XS Max') se:$(pick 'iPhone SE (3rd generation)' 'iPhone SE (2nd generation)' 'iPhone 16e' 'iPhone 17e') ipad:$(pick 'iPad Air 11-inch (M3)' 'iPad Air 11-inch (M4)' 'iPad Air 11-inch (M2)' 'iPad (A16)' 'iPad Pro 11-inch (M4)')"
echo "$SIZES"
shot() { sleep "${3:-4}"; xcrun simctl io "$1" screenshot "$OUT/$2.png" && echo "shot $2"; }
for pair in $SIZES; do
  tag="${pair%%:*}"; dt="${pair#*:}"; [ -z "$dt" ] && { echo "no devicetype for $tag"; continue; }
  U=$(xcrun simctl create "klarity-$tag" "$dt" "$RT"); xcrun simctl boot "$U"; xcrun simctl bootstatus "$U" -b
  xcrun simctl status_bar "$U" override --time 9:41 --batteryState charged --batteryLevel 100 --wifiBars 3 --cellularBars 4 || true
  xcrun simctl install "$U" "$APP"
  xcrun simctl privacy "$U" revoke notifications "$BID" || true
  xcrun simctl launch "$U" "$BID"; shot "$U" "$tag-01-launch-onboarding" 8
  for r in "/:02-today" "/apps:03-apps" "/insights:04-insights" "/settings:05-settings" "/paywall:06-paywall" "/setup:07-shortcuts-setup" "/pause/instagram:08-pause"; do
    xcrun simctl openurl "$U" "klarity://${r%%:*}" || true; shot "$U" "$tag-${r#*:}" 5
  done
  # relaunch check (cold start twice)
  xcrun simctl terminate "$U" "$BID"; xcrun simctl launch "$U" "$BID"; shot "$U" "$tag-09-relaunch" 6
  xcrun simctl spawn "$U" log show --last 3m --predicate 'process == "Klarity"' --style compact 2>/dev/null | grep -iE "crash|fatal|exception" | head -20 > "$OUT/$tag-crashgrep.txt" || true
  ls ~/Library/Logs/DiagnosticReports 2>/dev/null | grep -i klarity > "$OUT/$tag-crashreports.txt" || true
  xcrun simctl shutdown "$U"
done
ls -la "$OUT"
