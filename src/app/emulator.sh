set -x
P=de.apokalypsestadt.app
adb install -g android/app/build/outputs/apk/debug/app-debug.apk
adb shell appops set $P GET_USAGE_STATS allow
adb emu geo fix 9.87107 51.69915
adb shell settings put global hide_error_dialogs 1
adb logcat -c
adb shell monkey -p $P -c android.intent.category.LAUNCHER 1
mkdir -p b; for i in 1 2 3 4 5 6 7 8 9 10 11; do
  sleep 18; adb emu geo fix 9.87107 51.69915; adb exec-out screencap -p > b/$(printf %02d $i).png
  if adb logcat -d | grep -aq "SELBST Bildschirmzeit" && [ -z "$OK" ]; then
    sleep 2; adb shell uiautomator dump /sdcard/u.xml; adb pull /sdcard/u.xml u.xml
    XY=$(python3 -c "import re;s=open('u.xml',encoding='utf-8').read();m=re.search(r'text=.Got it.[^>]*?bounds=.\[(\d+),(\d+)\]\[(\d+),(\d+)\]',s);print((int(m[1])+int(m[3]))//2,(int(m[2])+int(m[4]))//2) if m else print('')")
    [ -z "$XY" ] && XY="956 2145"; adb shell input tap $XY; OK=1
  fi
done
adb logcat -d | grep -aE "SELBST|AndroidRuntime|FATAL|Capacitor/Console" | cut -c1-600 > app.log
adb shell dumpsys window | grep -i mCurrentFocus
tail -40 app.log; zip -qr Emulator.zip b app.log
