@echo off
echo === Building TindahanPOS Android APK ===
call npm install
call npm run build
if not exist "android" (
  call npx cap add android
)
powershell -Command "$p='android\app\src\main\AndroidManifest.xml'; $c=Get-Content $p -Raw; if ($c -notmatch 'android\.permission\.CAMERA') { $c -replace '<application', '<uses-permission android:name=\"android.permission.CAMERA\" />`n    <application' | Set-Content $p }"
call npx cap sync android
cd android
call gradlew.bat assembleDebug
echo.
echo DONE! Your APK is ready at:
echo android\app\build\outputs\apk\debug\app-debug.apk
pause
