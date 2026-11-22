# NIGHTFALL

A personal assistant and home screen for Android, in one app. Black-and-silver, private by default.

- **Assistant:** a daily briefing (weather, calendar, tasks, battery), tasks, notes, memories, reminders,
  automations, voice commands, home-screen widgets, and chat with Claude using **your own** Anthropic API key.
- **Home screen (launcher):** pages, dock, app drawer with fast search, folders, monochrome icons, built-in and
  third-party widgets, gestures. It sits next to your phone's own launcher: you choose it in Android's settings
  and can switch back at any time. Details: [`docs/LAUNCHER.md`](docs/LAUNCHER.md).

Android 12 or newer. Built and tested on a Galaxy M33 5G (Android 16 / One UI 8).

## Install

1. On your phone, open the GitHub **Releases** page and download `NIGHTFALL-x.y.z.apk`.
2. Open it. Android asks you to allow "Install unknown apps" for your browser or My Files. Allow it, then tap Install.
3. Open **NIGHTFALL**. To use the home screen: NIGHTFALL › Settings › Home › **Home screen** › Preview, or
   **Choose Home app**.

To check the download, compare its SHA-256 with the `.sha256` file published next to it.
The official signing certificate's SHA-256 is
`23dc40e8abda38036ae5736741f452f530baffe1cebde952e27f9b0cb3a35a31`.

**Uninstalling deletes all NIGHTFALL data** (tasks, notes, memories, reminders, API key). To stop using the
home screen, switch the default Home app back instead: Settings › Apps › Choose default apps › Home app.

## Privacy and permissions

Everything is stored only on the phone. The assistant's database is encrypted, and backups are disabled.
NIGHTFALL goes online only to send your chat messages to Claude (when you have added an API key) and to fetch
weather from Open-Meteo (when you have set a city). The home-screen code never goes online.

| Permission | Used for | When you're asked |
|---|---|---|
| Internet | Claude chat, weather | never (normal permission) |
| Notifications | reminders, automations | when you create your first reminder |
| Alarms & reminders | exact reminder times | optional, in Android settings |
| Run at startup | re-arm reminders after a restart | never (normal permission) |
| Calendar (read) | briefing and the Agenda widget | only if you tap "Connect calendar" |
| Usage access | suggest your most-used apps | optional, in Android settings |
| Expand status bar | swipe down on the home screen opens notifications | never (normal permission) |
| Request uninstall | "Uninstall" in an app's long-press menu opens Android's confirmation | never (normal permission) |

No microphone, contacts, SMS, location, storage, accessibility or device-admin permission.

## Build it yourself

Requirements: JDK 21 and the Android SDK (or just Android Studio).

```bash
git clone https://github.com/<owner>/nightfall.git
cd nightfall
echo "sdk.dir=$HOME/Android/Sdk" > local.properties     # path to your Android SDK
export JAVA_HOME=/path/to/jdk-21
./gradlew testDebugUnitTest      # unit tests
./gradlew assembleDebug          # app/build/outputs/apk/debug/app-debug.apk
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

Your build is signed with your own debug key. Android won't install it over the official app (different
signature), so uninstall the official app first. Note that uninstalling deletes its data.

## Contributing

1. Fork the repository and create a branch.
2. Make your change, and add or update unit tests where it makes sense (`app/src/test/`).
3. Run `./gradlew testDebugUnitTest lintDebug` and try the app on a phone or emulator.
4. Open a pull request that explains what changed and how you tested it.

Code layout:

| Path | What |
|---|---|
| `app/src/main/java/me/ibrahybrid/nightfall/` | assistant: `core/` (data, AI, reminders, voice, …), `ui/`, `widget/`, `tile/` |
| `app/src/main/java/me/ibrahybrid/nightfall/launcher/` | home screen ([architecture](docs/LAUNCHER.md#architecture)) |
| `web/` | NIGHTFALL web platform (Next.js + Supabase), in development |
| `docs/` | roadmap, decisions, changelog, known issues |

## Official releases (maintainer)

```bash
./gradlew assembleRelease
scripts/sign-release.sh          # needs keystore.properties + the release key (never committed)
```

The output is `dist/NIGHTFALL-<version>.apk` plus its `.sha256`. Upload both to a GitHub Release.

## License

[MIT](LICENSE). The bundled Lato font is under the SIL Open Font License ([`licenses/LATO-OFL.txt`](licenses/LATO-OFL.txt)).
