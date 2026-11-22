# NIGHTFALL Launcher

A native Android Home app (launcher) in Kotlin + Jetpack Compose. It sits **next to** One UI Home:
Android lists it as a Home app, and **you** choose it in Android's own settings. NIGHTFALL never
makes itself the default, never touches One UI Home, and needs no root, unlocked bootloader or custom ROM.

- Package: `me.ibrahybrid.nightfall.launcher` (debug build: `…launcher.debug`). It is separate from the NIGHTFALL assistant app (`me.ibrahybrid.nightfall`), so both can be installed.
- Android 12+ (minSdk 31), targetSdk 36. Built for the Galaxy M33 5G (Android 16 / One UI 8); compatible with Pixel 8 / 8 Pro.
- Standalone Gradle project in `launcher/`. The frozen Android app at the repository root is not modified.

## Features

| Area | What you get |
|---|---|
| Home screen | 1–7 pages, a configurable grid (3–6 columns × 4–8 rows), a main page, a page indicator, wallpaper parallax, and a **layout lock** |
| Dock | 3–6 slots, graphite/outline/none background, optional labels, apps or folders |
| App drawer | Swipe up. Ranked search (prefix, word, initials: "gm" → Google Maps; accents ignored). Enter opens the first result. Web and Play Store fallbacks. Frequent row, A–Z or most-used sort, Personal/Work/Private filter, hide apps |
| Folders | Move an app onto another app to make a folder. Rename, add, remove; a folder left with one app turns back into that app |
| Icons | Monochrome (each app's own Android 13+ themed icon in the accent colour on graphite; desaturated fallback), grayscale or original colours. Circle, squircle, rounded or system shape. Size 70–130% |
| Widgets | Built-in: Clock & date (with next alarm), Date, Battery, Agenda (calendar, optional permission), Frequent apps. **Any widget from your apps** (weather, calendar, notes…) through Android's AppWidgetHost, with resize, move, remove and reconfigure |
| Long-press | Apps: the app's own shortcuts (when NIGHTFALL is the default), Move, Rename, Remove, App info, Uninstall. Empty space: Widgets, Wallpaper, Settings, Add/remove page, Lock layout |
| Gestures | Swipe up, swipe down (default: notification shade) and double-tap, each mapped to: drawer, search, notifications, settings, main page or nothing |
| Theme | Pure black / dimmed wallpaper / wallpaper; accent silver, white, platinum or steel; animations off, subtle or standard |
| Productivity & AI | A settings page with one-tap shortcuts or folders for Claude, ChatGPT, Gemini, Perplexity, Copilot, notes and tasks, browsers, files, developer tools (and Android's Developer options) and study apps. It only uses package names: **no API keys, accounts or network access** |
| Work profile | Apps from the work profile (and Android 15 private space) appear with a badge; they launch through `LauncherApps` |

## Build

Requirements: JDK 21 (`JAVA_HOME` pointing to it, or run from Android Studio), Android SDK at `~/Android/Sdk` (`local.properties`).

```bash
cd ~/nightfall/launcher
./gradlew testDebugUnitTest   # 12 layout-engine unit tests
./gradlew assembleRelease     # app/build/outputs/apk/release/app-release.apk (~2.7 MB)
./gradlew assembleDebug       # debug build, installs side by side as "…launcher.debug"
./gradlew lintRelease         # 0 errors
```

A copy of the release APK is at `launcher/dist/NIGHTFALL-Launcher-1.0.0.apk` (`*.apk` is git-ignored).

**Signing:** official release APKs are signed with the NIGHTFALL release key
(certificate SHA-256 `23dc40e8abda38036ae5736741f452f530baffe1cebde952e27f9b0cb3a35a31`).
The key lives outside the repository and is never committed; the build reads it from
`launcher/keystore.properties` (git-ignored). Without that file, `assembleRelease` signs with your own
Android debug key, so anyone can build and install their own copy. Android refuses to update an app
signed with a different key: uninstall the official build first (this resets the layout).

## Install on the phone

**Easiest:** download `NIGHTFALL-Launcher-x.y.z.apk` from the GitHub **Releases** page on the phone,
open it, and allow "Install unknown apps" for your browser or My Files when Android asks.
Check the download against the `.sha256` file published next to it.

**With a computer:**

1. Enable USB or wireless debugging, then check that the phone is listed with `adb devices -l`.
2. `adb install -r launcher/dist/NIGHTFALL-Launcher-1.0.0.apk`. This only adds an app; nothing else changes.
3. Open **NIGHTFALL Launcher** from the app list. Tap **Preview** to try the home screen without changing anything (Back returns).

Without a computer, copy the APK to the phone and open it in My Files. Android asks you to allow "Install unknown apps" for My Files.

## Switching launchers

- **To NIGHTFALL:** NIGHTFALL settings › **Choose Home app** opens Android's *Default home app* screen; pick NIGHTFALL.
  Or: Settings › Apps › Choose default apps › Home app › NIGHTFALL.
- **Back to One UI Home:** the same screen (NIGHTFALL settings › **Switch Home app**), pick **One UI Home**.
- **Emergency:** uninstalling NIGHTFALL always returns you to One UI Home. Use Settings › Apps, or `adb uninstall me.ibrahybrid.nightfall.launcher`.
  One UI Home is a system app; NIGHTFALL never modifies, disables or uninstalls it.
- Hiding an app in NIGHTFALL only affects the NIGHTFALL drawer.

## Contributing

1. Fork the repository on GitHub and clone your fork.
2. Install JDK 21 and the Android SDK (or Android Studio), then create `launcher/local.properties` with `sdk.dir=/path/to/Android/Sdk`.
3. `cd launcher && ./gradlew testDebugUnitTest assembleDebug`, then `adb install -r app/build/outputs/apk/debug/app-debug.apk`.
   The debug build installs next to the official app as `…launcher.debug`.
4. Keep `./gradlew testDebugUnitTest lintRelease` green, then open a pull request.

## Architecture

```
launcher/app/src/main/java/me/ibrahybrid/nightfall/launcher/
├── LauncherApp.kt            singletons + first-run layout built from installed apps
├── HomeActivity.kt           HOME activity; widget bind/configure flow; Back/Home handling
├── SettingsActivity.kt       app icon entry: settings, preview, default-home switch
├── data/Model.kt             serializable layout + settings (one JSON file)
├── data/Layout.kt            pure grid engine (fits, place, move, folders, normalise) — unit-tested
├── data/LauncherStore.kt     StateFlow + atomic JSON persistence (AtomicFile, corrupt-file fallback)
├── apps/AppRepository.kt     LauncherApps: all profiles, live package callbacks, launch, shortcuts
├── apps/IconProvider.kt      monochrome/grayscale/shape rendering + LRU cache
├── widgets/WidgetManager.kt  AppWidgetHost + long-press-aware host view
├── system/                   Android hand-offs (default home, wallpaper, shade), calendar, app catalog
└── ui/                       Compose: home pager/grid/dock, drawer, folders, menus, picker, settings
```

Design choices:
- **One JSON file, no database.** The whole layout is small. The file is written atomically and debounced; a corrupt file is kept as `launcher.json.corrupt` and the launcher starts fresh instead of crashing.
- **Pure layout engine.** Every change is a pure function `LauncherConfig → LauncherConfig`, followed by `normalize()`. After a grid, dock or page change, items are clamped and re-flowed so nothing overlaps or disappears (unit-tested).
- **Moving uses "Move mode"** (long-press › Move, then tap the target cell, the dock or another app) rather than drag-and-drop. It is reliable across pages and with large widgets.

## Permissions

| Permission | Why | Prompt |
|---|---|---|
| `EXPAND_STATUS_BAR` | swipe-down opens the notification shade | none (normal) |
| `REQUEST_DELETE_PACKAGES` | "Uninstall" opens Android's own uninstall confirmation | none (normal) |
| `READ_CALENDAR` | Agenda widget only, read-only | only when you tap "Connect calendar" |

There is no internet, location, contacts, storage, accessibility or device-admin permission. Backup is disabled: the layout contains device-specific widget ids.

## Test results

Unit tests: `LayoutTest` 12/12 pass. Lint (release): 0 errors.

| Check | Android 16 emulator (1080×2400, 420 dpi) | Android 14 emulator (1440×3120, 560 dpi, release/R8) | Galaxy M33 |
|---|---|---|---|
| Listed as a Home app (`query-activities HOME`, Android's Default home app screen) | ✅ | — | pending |
| Preview without changing default | ✅ | ✅ | pending |
| Home: clock, icons, dock, wallpaper | ✅ | ✅ | pending |
| Swipe up → drawer, search + web fallback | ✅ | ✅ (drawer) | pending |
| Long-press menus (app, widget, empty space) | ✅ | — | pending |
| Move mode, app-on-app → folder, open folder | ✅ | — | pending |
| Built-in widget (Agenda) added | ✅ | — | pending |
| Third-party widget (Google Calendar) via Android's bind dialog | ✅ | — | pending |
| Set as default → Home key opens NIGHTFALL (`cmd role` = NIGHTFALL) | ✅ | — | pending |
| App shortcuts appear only while default (Chrome "New tab") | ✅ | — | pending |
| Switch back → Pixel Launcher default again, both still installed | ✅ | — | pending |
| Layout persists after force-stop (R8-shrunk serialization) | — | ✅ | pending |

Emulators ran read-only (`-read-only`), so the AVDs were not modified. "System UI isn't responding" right after a cold boot came from the emulator's software GPU, not from NIGHTFALL; it happened before NIGHTFALL was opened.

**Galaxy M33 testing is pending.** The phone was not connected over ADB during the build. The install needs your approval first.

## Known limitations (Android rules, not bugs)

- Notification shade, Quick Settings, lock screen, status/navigation bars and protected settings stay Android/One UI. NIGHTFALL can only *open* the shade, and does so via the same `StatusBarManager` call other launchers use (guarded; if a future Android blocks it, swipe-down falls back to search).
- **Recents and gesture-navigation animations** belong to the system launcher. With a third-party launcher, One UI and Pixel show their standard Recents; swipe-home animations are simpler than with One UI Home or Pixel Launcher. Samsung users can add *Good Lock › Home Up*, or use the 3-button navigation, if they prefer it.
- App shortcuts (long-press actions) are available only while NIGHTFALL is the default Home app.
- "Double-tap to lock" isn't offered: it needs an accessibility service or device admin.
- Pinned shortcuts that other apps ask to add ("Add to home screen") aren't supported yet.
- Samsung Secure Folder apps aren't exposed to third-party launchers.
- The device has a Google-managed **work profile**. Work apps are listed with a badge; if the profile is paused, launching shows "Work apps are paused". Cross-profile calendar is disallowed by policy, so Agenda shows personal calendars only.
- Weather: NIGHTFALL has no internet permission. Add your weather app's widget (Samsung Weather, Google) from the widget picker.

## Pixel 8 / Pixel 8 Pro compatibility

- Pixel 8 (1080×2400, ~428 dpi) and Pixel 8 Pro (1344×2992, ~489 dpi) shipped with Android 14 and update to 16+. minSdk 31 covers them.
- The Android 14 emulator test used a 1440×3120 / 560 dpi profile with the release build.
- Pixel Launcher stays installed; switching works exactly as on the emulator (Settings › Apps › Default apps › Home app).
- Themed (monochrome) icons are widespread on Pixel, so the Monochrome style looks most consistent there.
- Swipe-down → notification shade (`StatusBarManager.expandNotificationsPanel`) has **not yet been verified** on a device; it is guarded, and if Android blocks it, swipe-down opens search instead.
- Pixel's "At a Glance" and the Google feed (−1 screen) are Pixel Launcher-only features and are not available to third-party launchers.
- Recommended: 4×6 grid on Pixel 8, 5×6 on Pixel 8 Pro.
