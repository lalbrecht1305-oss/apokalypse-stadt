set -x
P=de.apokalypsestadt.app
adb install -g android/app/build/outputs/apk/debug/app-debug.apk
adb shell appops set $P GET_USAGE_STATS allow
adb emu geo fix 9.87107 51.69915
adb logcat -c
adb shell monkey -p $P -c android.intent.category.LAUNCHER 1
mkdir -p b; for i in 1 2 3 4 5 6 7 8 9; do sleep 22; adb emu geo fix 9.87107 51.69915; adb exec-out screencap -p > b/$i.png; done
adb logcat -d | grep -aE "SELBST|AndroidRuntime|FATAL|Capacitor/Console" | cut -c1-600 > app.log
adb shell dumpsys window | grep -i mCurrentFocus
tail -40 app.log; zip -qr Emulator.zip b app.log
