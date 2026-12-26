# Passt das frisch erzeugte iPhone-Projekt an: Texte für die Erlaubnis-Fragen, Symbol, Startbild, Version
import plistlib, os, subprocess, json, glob, sys
P = 'ios/App/App/Info.plist'; d = plistlib.load(open(P, 'rb'))
d.update({
  'CFBundleDisplayName': 'Apo-Stadt', 'CFBundleDevelopmentRegion': 'de', 'ITSAppUsesNonExemptEncryption': False,
  'NSLocationWhenInUseUsageDescription': 'Damit deine Figur auf der Karte mitläuft und Wege zu Funksprüchen zählen. Bei gesperrtem Handy nur, solange du einen Weg gestartet hast.',
  'NSMotionUsageDescription': 'Zählt deine Schritte. So bringen nur echte Wege zu Fuß etwas, keine Autofahrten.',
  'NSCameraUsageDescription': 'Für Beweis-Fotos bei Aufgaben. Die Fotos bleiben auf deinem Handy.',
  'NSPhotoLibraryUsageDescription': 'Um ein Foto als Beweis für eine Aufgabe auszuwählen. Es bleibt auf deinem Handy.',
  'NSHealthShareUsageDescription': 'Liest Schritte, Strecke, Stockwerke, Schlaf und Trainings, damit deine Aufgaben von selbst zählen.',
  'NSHealthUpdateUsageDescription': 'Die App schreibt nichts in Health. Apple verlangt diesen Text trotzdem.',
  'UIBackgroundModes': ['location'],
  'CFBundleURLTypes': [{'CFBundleURLName': 'de.apokalypsestadt.app', 'CFBundleURLSchemes': ['apostadt']}],
  'UIRequiresFullScreen': True, 'UIStatusBarStyle': 'UIStatusBarStyleLightContent', 'UIViewControllerBasedStatusBarAppearance': True,
  'UISupportedInterfaceOrientations': ['UIInterfaceOrientationPortrait'],
})
plistlib.dump(d, open(P, 'wb'))
plistlib.dump({'com.apple.developer.healthkit': True}, open('App.entitlements', 'wb'))
A = 'ios/App/App/Assets.xcassets'; ic = glob.glob(A + '/AppIcon.appiconset/*.png')
print('Symbole', ic)
subprocess.run(['sips', '-z', '1024', '1024', 'src/pwa/icon-maskable-512.png', '--out', '/tmp/icon.png'], check=True)
subprocess.run(['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '100', '/tmp/icon.png', '--out', '/tmp/icon.jpg'], check=True)  # ohne Durchsichtigkeit
for f in ic: subprocess.run(['sips', '-s', 'format', 'png', '/tmp/icon.jpg', '--out', f], check=True)
sp = glob.glob(A + '/Splash.imageset/*.png'); print('Startbild', sp)
subprocess.run(['sips', '-z', '700', '700', '/tmp/icon.jpg', '--out', '/tmp/s.jpg'], check=True)
subprocess.run(['sips', '--padToHeightWidth', '2732', '2732', '--padColor', '0F1A20', '/tmp/s.jpg', '--out', '/tmp/s2.jpg'], check=True)
for f in sp: subprocess.run(['sips', '-s', 'format', 'png', '/tmp/s2.jpg', '--out', f], check=True)
