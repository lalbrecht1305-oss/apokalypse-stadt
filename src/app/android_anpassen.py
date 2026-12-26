# Passt das frisch erzeugte Android-Projekt an: Erlaubnisse, eigenes Plugin, Symbol, Name, Version
import re, os, shutil, glob, sys
A = 'android/app/src/main'; J = A + '/java/de/apokalypsestadt/app'
m = open(A + '/AndroidManifest.xml', encoding='utf-8').read()
if 'xmlns:tools' not in m: m = m.replace('<manifest ', '<manifest xmlns:tools="http://schemas.android.com/tools" ', 1)
nur = {'READ_STEPS', 'READ_DISTANCE', 'READ_SLEEP', 'READ_FLOORS_CLIMBED', 'READ_EXERCISE'}
h = open('node_modules/@capgo/capacitor-health/android/src/main/AndroidManifest.xml', encoding='utf-8').read()
weg = [p for p in re.findall(r'uses-permission android:name="(android\.permission\.health\.[A-Z0-9_]+)"', h) if p.split('.')[-1] not in nur]  # nur fragen, was wir wirklich brauchen
extra = ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION', 'ACTIVITY_RECOGNITION', 'POST_NOTIFICATIONS', 'USE_EXACT_ALARM', 'SYSTEM_ALERT_WINDOW', 'FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_SPECIAL_USE', 'FOREGROUND_SERVICE_LOCATION', 'ACCESS_NOTIFICATION_POLICY', 'RECEIVE_BOOT_COMPLETED']
z = ''.join('    <uses-permission android:name="android.permission.%s" />\n' % p for p in extra if 'permission.' + p not in m)
z += '    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" android:maxSdkVersion="32" tools:node="replace" />\n'  # ab Android 13 reicht USE_EXACT_ALARM, sonst springt die App beim Timer in die Einstellungen
z += '    <uses-permission android:name="android.permission.PACKAGE_USAGE_STATS" tools:ignore="ProtectedPermissions" />\n'
z += ''.join('    <uses-permission android:name="%s" tools:node="remove" />\n' % p for p in weg)
z += '    <uses-feature android:name="android.hardware.location.gps" android:required="false" />\n    <queries><intent><action android:name="android.intent.action.MAIN" /><category android:name="android.intent.category.HOME" /></intent><intent><action android:name="android.intent.action.MAIN" /><category android:name="android.intent.category.LAUNCHER" /></intent><intent><action android:name="android.media.action.IMAGE_CAPTURE" /></intent></queries>\n'
m = m.replace('</manifest>', z + '</manifest>')
m = m.replace('android:name=".MainActivity"', 'android:name=".MainActivity"\n            android:screenOrientation="portrait"', 1)
m = m.replace('</activity>', '    <intent-filter><action android:name="android.intent.action.VIEW" /><category android:name="android.intent.category.DEFAULT" /><category android:name="android.intent.category.BROWSABLE" /><data android:scheme="apostadt" /></intent-filter>\n        </activity>', 1)
# Emoji-Schriften von den Google-Diensten abschalten: Beenden die sich, wuerde Android sonst unsere App samt Handysperre mitnehmen
m = m.replace('</application>', '''    <provider android:name="androidx.startup.InitializationProvider" android:authorities="${applicationId}.androidx-startup" android:exported="false" tools:node="merge">
            <meta-data android:name="androidx.emoji2.text.EmojiCompatInitializer" tools:node="remove" />
        </provider>
    </application>''')
m = m.replace('</application>', '''    <service android:name=".Sperre" android:exported="false" android:foregroundServiceType="specialUse">
            <property android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE" android:value="Selbst gestartete Handypause: haelt Videos, soziale Netzwerke und Spiele bis zum Ende des Timers zu" />
        </service>
        <receiver android:name=".Stumm" android:exported="false"><intent-filter><action android:name="android.intent.action.BOOT_COMPLETED" /></intent-filter></receiver>
        <receiver android:name="com.capgo.capacitor_background_geolocation.GeofenceBroadcastReceiver" tools:node="remove" />
        <receiver android:name="com.capgo.capacitor_background_geolocation.GeofenceBootReceiver" tools:node="remove" />
    </application>''')
open(A + '/AndroidManifest.xml', 'w', encoding='utf-8').write(m)
for f in ('Handyzeit', 'Sperre', 'Stumm'): shutil.copy('src/app/java/%s.java' % f, J + '/%s.java' % f)
open(J + '/MainActivity.java', 'w').write('''package de.apokalypsestadt.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private boolean sichtbar = false, seiteWeg = false;

    @Override
    public void onStart() { super.onStart(); sichtbar = true; if (seiteWeg) neu(); }

    @Override
    public void onStop() { super.onStop(); sichtbar = false; }

    private void neu() { seiteWeg = false; new android.os.Handler(android.os.Looper.getMainLooper()).post(() -> { if (!isFinishing() && !isDestroyed()) recreate(); }); }

    @Override
    public void onCreate(Bundle b) {
        registerPlugin(Handyzeit.class);
        super.onCreate(b);
        int dunkel = 0xFF0F1A20;
        getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(dunkel));
        ((android.view.View) getBridge().getWebView().getParent()).setBackgroundColor(dunkel);
        getBridge().getWebView().setBackgroundColor(dunkel);
        androidx.core.view.WindowInsetsControllerCompat w = androidx.core.view.WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        w.setAppearanceLightStatusBars(false);
        w.setAppearanceLightNavigationBars(false);
        // Raeumt Android die Seite aus dem Speicher, wuerde es sonst die ganze App samt Handysperre beenden. So laeuft die Sperre weiter und die Stadt laedt neu.
        getBridge().addWebViewListener(new com.getcapacitor.WebViewListener() {
            @Override
            public boolean onRenderProcessGone(android.webkit.WebView v, android.webkit.RenderProcessGoneDetail d) {
                android.util.Log.w("Apo", "Seite aus dem Speicher geraeumt, sichtbar=" + sichtbar);
                if (sichtbar) neu(); else seiteWeg = true;
                return true;
            }
        });
        // Zurueck-Taste: erst Fenster und Seiten schliessen, dann in den Hintergrund. Nie die laufende Stadt beenden.
        getOnBackPressedDispatcher().addCallback(this, new androidx.activity.OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                getBridge().getWebView().evaluateJavascript("!!(window.zurueck&&window.zurueck())", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
            }
        });
    }
}
''')
g = open('android/app/build.gradle').read()
g = re.sub(r'versionCode \d+', 'versionCode ' + os.environ.get('NUMMER', '1'), g); g = re.sub(r'versionName "[^"]+"', 'versionName "6.0"', g)
open('android/app/build.gradle', 'w').write(g)
v = open('android/variables.gradle').read(); v = re.sub(r'minSdkVersion = (\d+)', lambda q: 'minSdkVersion = %d' % max(26, int(q[1])), v); open('android/variables.gradle', 'w').write(v); print(v)
s = open(A + '/res/values/strings.xml').read(); s = re.sub(r'(<string name="app_name">)[^<]*', r'\1Apo-Stadt', s); open(A + '/res/values/strings.xml', 'w').write(s)
st = A + '/res/values/styles.xml'; t = open(st).read()
t = t.replace('<item name="android:background">@null</item>', '<item name="android:background">@null</item>\n        <item name="android:windowBackground">@color/nacht</item>', 1); assert 'nacht' in t
open(st, 'w').write(t); open(A + '/res/values/nacht.xml', 'w').write('<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="nacht">#0F1A20</color></resources>\n')
from PIL import Image
icon = Image.open('src/pwa/icon-512.png').convert('RGBA'); mask = Image.open('src/pwa/icon-maskable-512.png').convert('RGBA')
for d, k in (('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)):
    o = A + '/res/mipmap-' + d; icon.resize((k, k), Image.LANCZOS).save(o + '/ic_launcher.png'); icon.resize((k, k), Image.LANCZOS).save(o + '/ic_launcher_round.png')
    n = round(k * 108 / 48); mask.resize((n, n), Image.LANCZOS).save(o + '/ic_launcher_foreground.png')
for f in glob.glob(A + '/res/drawable*/splash.png'):
    b, h2 = Image.open(f).size; t = Image.new('RGB', (b, h2), '#0f1a20'); q = min(b, h2) // 3; i = icon.resize((q, q), Image.LANCZOS); t.paste(i, ((b - q) // 2, (h2 - q) // 2), i); t.save(f)
bg = A + '/res/values/ic_launcher_background.xml'
if os.path.exists(bg): open(bg, 'w').write('<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="ic_launcher_background">#0F1A20</color></resources>\n')
