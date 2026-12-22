<h1 align="center">SnipTranslate</h1>

<p align="center">
  <strong>Capture text anywhere on your screen and translate it in place.</strong>
</p>

<p align="center">
  <a href="https://github.com/daniloxn/snip-tauri/releases"><img alt="Download for Windows" src="https://img.shields.io/badge/Download-Windows%20x64-2563eb?style=flat-square&logo=windows"></a>
  <img alt="Version 0.1.0" src="https://img.shields.io/badge/version-0.1.0-52525b?style=flat-square">
  <img alt="Tauri 2" src="https://img.shields.io/badge/Tauri-2-24c8db?style=flat-square&logo=tauri&logoColor=white">
  <img alt="Rust" src="https://img.shields.io/badge/Rust-backend-000000?style=flat-square&logo=rust">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-149eca?style=flat-square&logo=react&logoColor=white">
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#installation">Installation</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#configuration">Configuration</a> ·
  <a href="#development">Development</a> ·
  <a href="#architecture">Architecture</a>
</p>

![SnipTranslate's floating translation island showing a Brazilian Portuguese translation and the original English text over a sample document](docs/screenshots/translation.png)

## About

**SnipTranslate** is a Windows desktop utility for reading text from screenshots and translating copied text. It is designed for people who regularly encounter content in other languages, whether in documents, games, videos, images, or applications that make text difficult to select.

Press a global keyboard shortcut, select a region of the screen, and read the translation in a floating panel at the top of your monitor. Native Windows optical character recognition (OCR), optional Gemini-powered OCR, and several translation providers support the same workflow from capture to result.

SnipTranslate stays available in the system tray between translations. The application interface is currently in Brazilian Portuguese.

## Features

- **Screen OCR** — select a region of a monitor using a transparent, dimmed capture overlay.
- **Clipboard translation** — translate text that you have copied from any application.
- **Floating translation island** — view the translation alongside the original text, copy either version, or switch the target language directly in the result.
- **Native OCR** — recognize text locally with Windows OCR and the installed Windows recognition languages.
- **Optional online OCR** — use Google Gemini for challenging images and handwriting with your own API key.
- **Translation fallback** — try DeepL when configured, followed by Google Translate and then Gemini when a key is available.
- **Custom global shortcuts** — record a key combination or construct it manually in settings, with validation and feedback when Windows rejects a shortcut.
- **Automatic dismissal** — configure the result display time from 3 to 120 seconds. Hovering over the island pauses dismissal.
- **Translation history** — search, revisit, and copy the last 100 successful translations stored on your computer.
- **System appearance** — light and dark themes follow your operating system's color preference.

## Installation

### Requirements

- Windows 10 or 11 on an x64 (64-bit) system.
- Microsoft Edge WebView2 Runtime for displaying the application.
- Installed Windows OCR language support for local text recognition.
- An internet connection for translation and optional Gemini OCR.

### Download

Visit the [GitHub Releases page](https://github.com/daniloxn/snip-tauri/releases) and download one of the Windows installers. The published v0.1.0 release predates the rename to SnipTranslate and uses the original installer filenames.

| Installer | Format |
| --- | --- |
| `snip-v0_0.1.0_x64-setup.exe` | NSIS guided installer |
| `snip-v0_0.1.0_x64_en-US.msi` | Windows Installer package |

Run your preferred installer and open the application from Windows. The current source code builds installers with the SnipTranslate product name.

The renamed NSIS installer may appear as a separate entry in Windows Installed Apps alongside the original package. SnipTranslate retains the existing settings directory and MSI upgrade identifier.

See the [v0.1.0 release notes](docs/releases/v0.1.0.md) for release highlights and installer checksums. The current installers are unsigned.

## Quick start

1. Open SnipTranslate and select your preferred target language under **Geral** (General).
2. Leave **Windows** selected under text recognition to use local OCR, or configure Gemini for online recognition.
3. Press <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd> and drag a rectangle around the text you want to translate.
4. Release the mouse button. SnipTranslate reads the selected region and presents the result in the floating island.
5. Use **Copiar** (Copy) to copy the translation or original text, or select another language in the island.

To translate text you can already select, copy it with <kbd>Ctrl</kbd> + <kbd>C</kbd>, then press <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>D</kbd>. SnipTranslate reads the text from the clipboard and skips OCR.

### Default shortcuts

| Shortcut | Action |
| --- | --- |
| <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd> | Open the screen selection overlay |
| <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>D</kbd> | Translate copied text |
| <kbd>Esc</kbd> | Cancel the capture or close the focused translation island |

You can change both global shortcuts under **Atalhos** (Shortcuts). Closing the settings window keeps SnipTranslate running in the tray. Double-click the tray icon or choose **Abrir Janela** (Open window) to return to settings, and choose **Sair** (Exit) to quit.

## Screenshots

### Select a region of the screen

The overlay dims the monitor and displays the dimensions of the selected area while you drag.

![The screen capture overlay highlighting a paragraph and showing the selected region dimensions](docs/screenshots/capture.png)

### Configure your workflow

Choose the recognition engine, recognition language, target language, and result duration. The settings UI adapts to light and dark system themes.

| Light theme | Dark theme |
| --- | --- |
| [![General settings in light mode](docs/screenshots/settings.png)](docs/screenshots/settings.png) | [![General settings in dark mode](docs/screenshots/settings-dark.png)](docs/screenshots/settings-dark.png) |

### Shortcuts and translation history

Assign the shortcuts that fit your workflow, and return to previous translations through a searchable history.

| Custom shortcuts | Translation history |
| --- | --- |
| [![Screen capture and clipboard shortcut settings](docs/screenshots/shortcuts.png)](docs/screenshots/shortcuts.png) | [![Searchable translation history with original and translated text](docs/screenshots/history.png)](docs/screenshots/history.png) |

*The screenshots show the application's actual frontend rendered with demonstration text, sample history, and simulated native responses.*

## Configuration

### Recognition engines

| Engine | Where recognition runs | Requirements |
| --- | --- | --- |
| Windows OCR (default) | Locally, through `Windows.Media.Ocr` | A supported Windows OCR language |
| Google Gemini | Online, by sending the selected image to Google | Internet and a Gemini API key |

The automatic Windows OCR setting uses the recognition languages available in the current Windows user profile. You can also select a specific installed recognition language. To add a language, see Microsoft's [Windows language pack instructions](https://support.microsoft.com/en-us/windows/hardware/input-devices/language-packs-for-windows).

### Translation providers

SnipTranslate tries the following services in order. If a request fails, it advances to the next available provider.

| Priority | Provider | Configuration |
| --- | --- | --- |
| 1 | [DeepL API Free](https://www.deepl.com/pro-api) | Optional API key, used as the preferred translator when configured |
| 2 | Google Translate | Uses the public translation endpoint, with no key configured in SnipTranslate |
| 3 | [Google Gemini](https://aistudio.google.com/apikey) | Optional Gemini API key, used as the final translation fallback |

The default workflow uses Windows OCR and Google Translate. Open **Chaves de API** (API keys) to configure DeepL or Gemini, then save your changes. Gemini is required when the online OCR engine is selected.

![API key settings for configuring optional DeepL and Google Gemini integrations](docs/screenshots/api-keys.png)

Translation availability depends on these external services, their quotas, and their API behavior.

### Languages and defaults

The target language selector offers Brazilian Portuguese, US English, Spanish, French, German, Italian, Japanese, Simplified Chinese, and Russian. Recognition languages for native OCR come from the Windows installation.

| Setting | Default |
| --- | --- |
| OCR engine | Windows (local) |
| Recognition language | Automatic (Windows user profile) |
| Target language | Brazilian Portuguese (`pt-BR`) |
| Island display duration | 15 seconds |
| Capture shortcut | `Ctrl+Shift+S` |
| Clipboard shortcut | `Ctrl+Shift+D` |
| API keys | Empty |

## Privacy and local data

Screen captures are processed in memory. With Windows OCR enabled, recognition stays on the device. The resulting text is sent to the selected online translation service. With Gemini OCR enabled, the captured image is sent to Google for recognition.

Settings and history are stored as JSON in the Tauri application configuration directory, typically `%APPDATA%\com.danil.snip-v0\` on Windows. The existing application identifier is retained so saved settings and translation history remain accessible after the rename.

| File | Contents |
| --- | --- |
| `settings.json` | Language and OCR preferences, shortcuts, display duration, and API keys |
| `history.json` | Up to 100 successful translations, including original text, translated text, languages, and timestamps |

API keys and saved translations are stored in plaintext. The **Histórico** (History) page lets you clear all saved translations. Consider the privacy practices of the translation providers before processing sensitive content.

## Tech stack

| Layer | Technology |
| --- | --- |
| Desktop framework | [Tauri 2](https://v2.tauri.app/) and Microsoft Edge WebView2 |
| Frontend | [React 19](https://react.dev/), [TypeScript 5.8](https://www.typescriptlang.org/), CSS |
| Backend | [Rust](https://www.rust-lang.org/) (2021 edition) |
| Build tooling | [Vite 7](https://vite.dev/), [pnpm](https://pnpm.io/), Cargo |
| Screen capture | [screenshots](https://crates.io/crates/screenshots), [png](https://crates.io/crates/png) |
| Local OCR | [windows-rs](https://github.com/microsoft/windows-rs), Windows Runtime OCR |
| Online OCR and translation | [reqwest](https://crates.io/crates/reqwest), DeepL, Google Translate, Google Gemini |
| Desktop integration | Tauri global shortcut plugin, Win32 window APIs, [arboard](https://crates.io/crates/arboard) |
| Persistence | [Serde](https://serde.rs/), JSON, [chrono](https://crates.io/crates/chrono) |
| Distribution | Tauri bundler, NSIS, WiX |

## Development

Build and develop on Windows. The application uses Windows-specific OCR and native window APIs.

### Prerequisites

- [Git](https://git-scm.com/)
- [Node.js](https://nodejs.org/) and [pnpm](https://pnpm.io/installation) compatible with the project's dependencies
- [Rust](https://rustup.rs/) with the stable MSVC toolchain
- [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) with the Desktop development with C++ workload and Windows SDK
- [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/)

Follow the [official Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/#windows) for help installing the native toolchain. The v0.1.0 Windows x64 build was verified using Node.js 26.15.0, pnpm 12.30.1, and Rust 1.100.1.

### Run the desktop app locally

```bash
git clone https://github.com/daniloxn/snip-tauri.git
cd snip-tauri
pnpm install --frozen-lockfile
pnpm tauri dev
```

The Tauri development command starts the Vite server on port 1422 and launches the desktop application with hot reloading.

### Build a production release

```bash
pnpm tauri build
```

This runs TypeScript validation and the Vite production build, compiles the Rust application in release mode, and creates the Windows installers.

The default Windows x64 outputs are located in:

```text
src-tauri/target/release/
├── sniptranslate.exe
└── bundle/
    ├── msi/
    │   └── SnipTranslate_0.1.0_x64_en-US.msi
    └── nsis/
        └── SnipTranslate_0.1.0_x64-setup.exe
```

### Other development commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start the Vite frontend server |
| `pnpm build` | Type-check and build the frontend into `dist/` |
| `pnpm preview` | Serve the production frontend bundle |
| `cargo test --manifest-path src-tauri/Cargo.toml` | Run the Rust unit tests |

The frontend communicates with native Tauri commands, so use `pnpm tauri dev` for the full desktop workflow.

## Architecture

The React frontend is rendered in separate WebView2 windows controlled by a single Rust application. Tauri commands and events connect those windows to native screen capture, OCR, translation, clipboard access, and local storage.

```mermaid
flowchart TD
    A["Global keyboard shortcut"] --> B{"Input source"}
    B -->|Screen region| C["Capture overlay"]
    C --> D["In-memory PNG capture"]
    D --> E{"OCR engine"}
    E -->|Local| F["Windows OCR"]
    E -->|Online| G["Gemini OCR"]
    B -->|Copied text| H["Native clipboard"]
    F --> I["Extracted text"]
    G --> I
    H --> I
    I --> J["Translation provider fallback"]
    J --> K["Floating translation island"]
    J -->|Successful translation| L["Local history"]
    K -->|Change target language| J
```

### Desktop windows

| Window | Route | Responsibility |
| --- | --- | --- |
| Settings | `/` | General preferences, shortcuts, API keys, history |
| Capture overlay | `/overlay` | One transparent selection window per detected monitor |
| Translation island | `/island` | A reusable topmost window for loading, results, error messages, and language selection |

The Rust backend captures the selected region after hiding the overlay, keeps image data in memory, and performs OCR and translation off the UI thread. The island tracks translation sessions to discard stale results and uses native Windows hit testing so the transparent space around the panel passes mouse clicks through.

### Project structure

```text
snip-tauri/
├── docs/
│   ├── releases/              # GitHub release notes
│   └── screenshots/           # Application presentation images
├── public/                    # Static frontend assets
├── src/
│   ├── main.tsx               # React entry point and window route selection
│   ├── Settings.tsx           # Preferences, API keys, and history
│   ├── Overlay.tsx            # Canvas-based screen region selection
│   ├── Island.tsx             # Floating translation interface
│   ├── ShortcutField.tsx      # Shortcut recording and editing controls
│   ├── shortcuts.ts           # Shortcut parsing and validation
│   ├── languages.ts           # Language options and display names
│   ├── icons.tsx              # Shared interface icons
│   └── styles.css             # Shared styles, themes, and animations
├── src-tauri/
│   ├── src/
│   │   ├── main.rs            # Native executable entry point
│   │   ├── lib.rs             # Tauri commands, OCR, translation, tray, and storage
│   │   └── island.rs          # Island lifecycle and native window interaction
│   ├── capabilities/          # Tauri window and command permissions
│   ├── icons/                 # Desktop and installer icons
│   ├── build.rs               # Cargo build integration
│   ├── Cargo.toml             # Rust package and dependencies
│   ├── Cargo.lock             # Locked Rust dependency versions
│   └── tauri.conf.json        # App identity, window, build, and bundle configuration
├── index.html                 # HTML frontend entry point
├── package.json               # Frontend dependencies and scripts
├── pnpm-lock.yaml             # Locked frontend dependency versions
├── pnpm-workspace.yaml        # pnpm workspace configuration
├── vite.config.ts             # Vite dev server and build settings
├── tsconfig.json              # TypeScript configuration
└── README.md
```

The tree shows the main files for the current desktop workflow. The generated frontend bundle lives in `dist/`, and Cargo build output lives in `src-tauri/target/`.

## Troubleshooting

| Issue | What to try |
| --- | --- |
| The keyboard shortcut does nothing | Make sure SnipTranslate is running in the system tray. Choose another combination if Windows or another app owns the shortcut. |
| The capture contains no recognized text | Select a clearer region, check the installed Windows OCR language, or try Gemini OCR with a configured key. |
| The result contains original text but the translation failed | Check your internet connection and provider availability. Retry from the island or select another target language. |
| Gemini OCR fails | Check the API key, quota, and available Gemini models. |
| The development build fails on Rust or native dependencies | Verify the MSVC Rust toolchain, C++ Build Tools, Windows SDK, and WebView2 prerequisites. |

## Contributing

Bug reports, feature suggestions, and pull requests are welcome. When reporting a capture or translation issue, include the SnipTranslate version, Windows version, display scaling, selected OCR engine, and steps to reproduce. Use sample text and omit API keys and sensitive content.

- [Open an issue](https://github.com/daniloxn/snip-tauri/issues)
- [Browse pull requests](https://github.com/daniloxn/snip-tauri/pulls)
- [View releases](https://github.com/daniloxn/snip-tauri/releases)

## License

A project license has yet to be specified in this repository.
