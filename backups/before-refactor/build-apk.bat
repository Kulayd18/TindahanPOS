@echo off
echo === Building TindahanPOS Android APK ===
call npm install
call npm run build
if not exist "android" (
  call npx cap add android
)
powershell -Command "(Get-Content android\app\src\main\AndroidManifest.xml) -replace '<application', '<uses-permission android:name="android.permission.CAMERA" />`n    <application' | Set-Content android\app\src\main\AndroidManifest.xml"
call npx cap sync android
cd android
call gradlew.bat assembleDebug
echo.
echo DONE! Your APK is ready at:
echo android\app\build\outputs\apk\debug\app-debug.apk
pause
