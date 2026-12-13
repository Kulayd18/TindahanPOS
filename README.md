# TindahanPOS — Android APK Builder Package

This package contains the complete **TindahanPOS** mobile app (Dual-Mode QR/Barcode Scanner, Sari-Sari Store Inventory & Sorting, Checkout with Sukli Calculator, and Data Analytics) pre-configured with **Capacitor** to compile into a real Android `.apk`.

---

## Option A: Build the `.apk` in the Cloud (No Android Studio Needed — Works from Phone or PC)

1. Go to [github.com](https://github.com) and create a **New Repository** (e.g., `tindahan-pos`).
2. Extract this ZIP and upload all files (including the `.github` folder) into that repository.
3. Open the **Actions** tab in your GitHub repository.
4. Click **Build TindahanPOS Android APK** -> **Run workflow** (or wait ~3 minutes after uploading).
5. Once the green checkmark appears, scroll down to **Artifacts** and tap **TindahanPOS-APK** to download `app-debug.apk` directly to your Android phone and install it!

---

## Option B: Build Locally on Your Computer

1. Make sure **Node.js (v18+)** and **Android Studio / JDK 17** are installed.
2. Run the build script:
   - **Windows:** Double-click `build-apk.bat`
   - **Mac / Linux:** Run `bash build-apk.sh`
3. Copy `android/app/build/outputs/apk/debug/app-debug.apk` to your phone and install it.
