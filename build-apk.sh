#!/usr/bin/env bash
set -e
echo "=== Building TindahanPOS Android APK ==="
npm install
npm run build
if [ ! -d "android" ]; then
  npx cap add android
fi
if ! grep -q "android.permission.CAMERA" android/app/src/main/AndroidManifest.xml; then
  sed -i.bak 's|<application|<uses-permission android:name="android.permission.CAMERA" />\n    <application|' android/app/src/main/AndroidManifest.xml
fi
npx cap sync android
cd android
chmod +x gradlew
./gradlew assembleDebug
echo ""
echo "DONE! Your APK is ready at:"
echo "android/app/build/outputs/apk/debug/app-debug.apk"
