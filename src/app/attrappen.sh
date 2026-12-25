# Leere Test-Apps mit echten Paketnamen, damit man im Emulator WhatsApp, TikTok und ein Spiel öffnen kann
set -e
BT=$(ls -d $ANDROID_HOME/build-tools/* | tail -1); PL=$(ls -d $ANDROID_HOME/platforms/android-3[4-9]* | head -1)/android.jar; mkdir -p attr; cd attr
[ -f k.jks ] || keytool -genkeypair -keystore k.jks -storepass android -keypass android -alias a -keyalg RSA -keysize 2048 -validity 999 -dname CN=Test
bau() { echo "<manifest xmlns:android=\"http://schemas.android.com/apk/res/android\" package=\"$1\" android:versionCode=\"1\"><uses-sdk android:minSdkVersion=\"26\" android:targetSdkVersion=\"34\"/><application android:label=\"$2\" android:hasCode=\"false\" $3><activity android:name=\"android.app.Activity\" android:exported=\"true\"><intent-filter><action android:name=\"android.intent.action.MAIN\"/><category android:name=\"android.intent.category.LAUNCHER\"/></intent-filter></activity></application></manifest>" > AndroidManifest.xml
  $BT/aapt2 link -o u.apk -I $PL --manifest AndroidManifest.xml; $BT/zipalign -f 4 u.apk $1.apk; $BT/apksigner sign --ks k.jks --ks-pass pass:android $1.apk; }
bau com.whatsapp WhatsApp 'android:appCategory="social"'
bau com.zhiliaoapp.musically TikTok ''
bau com.test.spiel Testspiel 'android:appCategory="game"'
bau com.test.bank Testbank ''
ls -la *.apk
