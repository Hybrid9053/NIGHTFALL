# NIGHTFALL home screen

The home screen (launcher) part of the NIGHTFALL app, in Kotlin + Jetpack Compose. It sits **next to**
One UI Home: Android lists NIGHTFALL as a Home app, and **you** choose it in Android's own settings.
NIGHTFALL never makes itself the default, never touches One UI Home, and needs no root, unlocked
bootloader or custom ROM.

- Part of the single NIGHTFALL app (`me.ibrahybrid.nightfall`) since 2.0.0. Code: `app/src/main/java/me/ibrahybrid/nightfall/launcher/`.
- The home-screen activities run in their own `:home` process, so a crash in the assistant never takes the
  home screen down (and vice versa). The two halves share no data: the layout is `files/launcher.json`,
  the assistant keeps its encrypted database.
- One app icon: **NIGHTFALL** opens the assistant. Home-screen settings: NIGHTFALL › Settings › Home › **Home screen**
  (or long-press empty space on the home screen › Settings). From the home screen, double-tap empty space
  (default) or the NIGHTFALL icon opens the assistant.
- Android 12+ (minSdk 31), targetSdk 36. Built for the Galaxy M33 5G (Android 16 / One UI 8); compatible with Pixel 8 / 8 Pro.

Build, install, signing and contributing: see the [main README](../README.md).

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

## Switching launchers

- **To NIGHTFALL:** NIGHTFALL › Settings › Home screen › **Choose Home app** opens Android's *Default home app* screen; pick NIGHTFALL.
  Or: Settings › Apps › Choose default apps › Home app › NIGHTFALL.
- **Back to One UI Home:** the same screen (**Switch Home app**), pick **One UI Home**.
- **Emergency:** Settings › Apps › Choose default apps › Home app › One UI Home always works.
  Uninstalling NIGHTFALL also returns you to One UI Home, **but it deletes all assistant data too** (tasks, notes,
  memories, reminders, API key), so switch the default instead. One UI Home is a system app; NIGHTFALL never modifies,
  disables or uninstalls it.
- Hiding an app in NIGHTFALL only affects the NIGHTFALL drawer.

## Architecture

```
app/src/main/java/me/ibrahybrid/nightfall/launcher/
├── LauncherApp.kt            home-screen services (created by NightfallApp in the :home process) + first-run layout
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

These are the home screen's own permissions. The app as a whole also has the assistant's permissions (internet for Claude and weather, notifications, exact alarms, boot, usage access); see the main README. The home-screen code makes no network requests. There is no location, contacts, storage, accessibility or device-admin permission. Backup is disabled.

## Test results

Unit tests: `LayoutTest` 14/14 pass (plus the assistant's `CommandParserTest` 12/12).

| Check | Android 16 emulator (1080×2400, 420 dpi) | Android 14 emulator (1440×3120, 560 dpi, release/R8) | Galaxy M33 |
|---|---|---|---|
| Listed as a Home app (`query-activities HOME`, Android's Default home app screen) | ✅ | — | ✅ (2.0.0) |
| Preview without changing default | ✅ | ✅ | ✅ (2.0.0) |
| Home: clock, icons, dock, wallpaper | ✅ | ✅ | ✅ (2.0.0, release/R8) |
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

**Galaxy M33 (2.0.0, 2026-11-22):** installed as an update over NIGHTFALL 1.0.0 with assistant data intact; assistant and home screen
open in separate processes (`me.ibrahybrid.nightfall`, `me.ibrahybrid.nightfall:home`) with no crashes. The remaining rows need
hands-on use on the phone.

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
