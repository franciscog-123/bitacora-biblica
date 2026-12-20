#!/usr/bin/env python3
"""Configura privacidad (sin permiso INTERNET), firma release y textos del proyecto Android."""
import os, re

MANIFEST_PATH = os.path.join("android", "app", "src", "main", "AndroidManifest.xml")
GRADLE_PATH = os.path.join("android", "app", "build.gradle")
STRINGS_PATH = os.path.join("android", "app", "src", "main", "res", "values", "strings.xml")

def patch_manifest():
    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        text = f.read()
    if "xmlns:tools=" not in text:
        text = text.replace(
            'xmlns:android="http://schemas.android.com/apk/res/android"',
            'xmlns:android="http://schemas.android.com/apk/res/android"\n    xmlns:tools="http://schemas.android.com/tools"',
            1
        )
    for p in ("INTERNET", "ACCESS_NETWORK_STATE", "POST_NOTIFICATIONS", "SCHEDULE_EXACT_ALARM", "RECEIVE_BOOT_COMPLETED", "WAKE_LOCK", "VIBRATE"):
        text = re.sub(rf'\s*<uses-permission[^>]*android\.permission\.{p}[^>]*/>', "", text)
    perms = (
        '\n    <!-- Privacidad verificable: se elimina acceso a Internet -->\n'
        '    <uses-permission android:name="android.permission.INTERNET" tools:node="remove" />\n'
        '    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" tools:node="remove" />\n'
        '    <!-- Permisos mínimos locales para alarmas y recordatorios offline -->\n'
        '    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n'
        '    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" />\n'
        '    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />\n'
        '    <uses-permission android:name="android.permission.WAKE_LOCK" />\n'
        '    <uses-permission android:name="android.permission.VIBRATE" />\n'
    )
    text = text.replace("</manifest>", perms + "</manifest>")
    if "android:allowBackup=" in text:
        text = re.sub(r'android:allowBackup="(true|false)"', 'android:allowBackup="false"', text)
    else:
        text = text.replace("<application", '<application\n        android:allowBackup="false"', 1)
    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        f.write(text)
    print("[configure-android] AndroidManifest.xml parcheado sin INTERNET.")

def patch_gradle():
    with open(GRADLE_PATH, "r", encoding="utf-8") as f:
        text = f.read()
    if "BITACORA_SIGNING_CONFIGURED" in text:
        return
    signing_block = (
        "\n    // BITACORA_SIGNING_CONFIGURED\n"
        "    signingConfigs {\n"
        "        release {\n"
        "            def ksPath = System.getenv(\"KEYSTORE_FILE\")\n"
        "            if (ksPath != null && new File(ksPath).exists()) {\n"
        "                storeFile file(ksPath)\n"
        "                storePassword System.getenv(\"KEYSTORE_PASSWORD\")\n"
        "                keyAlias System.getenv(\"KEY_ALIAS\")\n"
        "                keyPassword System.getenv(\"KEY_PASSWORD\")\n"
        "            }\n"
        "        }\n"
        "    }\n\n"
    )
    if "buildTypes {" not in text:
        raise RuntimeError("No se encontró buildTypes en build.gradle")

    release_patch = (
        "release {\n"
        "            def ksCheck = System.getenv(\"KEYSTORE_FILE\")\n"
        "            if (ksCheck != null && new File(ksCheck).exists()) {\n"
        "                signingConfig signingConfigs.release\n"
        "            }"
    )
    head, tail = text.split("buildTypes {", 1)
    tail = re.sub(r"release\s*\{", release_patch, tail, count=1)
    text = head + "buildTypes {" + tail
    text = text.replace("buildTypes {", signing_block + "    buildTypes {", 1)
    text = re.sub(r"versionCode\s+\d+", "versionCode 1", text, count=1)
    text = re.sub(r'versionName\s+"[^"]+"', 'versionName "0.1.0"', text, count=1)
    with open(GRADLE_PATH, "w", encoding="utf-8") as f:
        f.write(text)
    print("[configure-android] build.gradle actualizado con firma release.")

def patch_strings():
    if not os.path.exists(STRINGS_PATH): return
    with open(STRINGS_PATH, "r", encoding="utf-8") as f: text = f.read()
    text = re.sub(r'<string name="app_name">.*?</string>', '<string name="app_name">Bitácora Bíblica</string>', text)
    text = re.sub(r'<string name="title_activity_main">.*?</string>', '<string name="title_activity_main">Bitácora Bíblica</string>', text)
    with open(STRINGS_PATH, "w", encoding="utf-8") as f: f.write(text)
    print("[configure-android] strings.xml actualizado.")

if __name__ == "__main__":
    patch_manifest()
    patch_gradle()
    patch_strings()
