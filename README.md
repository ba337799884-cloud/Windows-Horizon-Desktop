# Windows Horizon Desktop

A Windows-inspired desktop experience that runs as a static website in your browser.

## What is included

- A short Windows-style boot screen, followed directly by the desktop.
- A Windows 11-inspired desktop wallpaper with draggable desktop shortcuts. Icon positions are saved in the browser and kept inside the desktop when the window is resized.
- The Start menu opens automatically after boot, with a search field, pinned tiles, recommended items, user profile, and power icon.
- A centered taskbar with Start, search, task view, pinned visual shortcuts, and system tray.
- An in-window Edge-style browser with the supplied website link preloaded and an open-in-new-tab fallback.
- A centered Games app with 2048 loaded from the selected BlazerGames repository.
- An eFootball launcher that opens the official Steam game page or hands off to the installed Windows game through Steam.
- A centered FPS Booster app with a live Horizon-page FPS meter, safe Windows gaming checks and a GitHub FPS-monitor reference.
- A centered Graphics AI helper with resolution-based DLSS suggestions for supported games.
- A visual Settings window with Home, Display, Personalization, System Information, and a safe Windows Optimization Guide.
- A browser-only review checklist for power mode, startup apps, storage, and per-app graphics.
- Clear reminders to keep Windows security protections enabled.
- Draggable and resizable Settings, File Explorer, file-preview, and app windows, with close, minimize, maximize, restore, and taskbar restore controls.
- A local 2048 puzzle game from the selected source repository, with its MIT license and attribution.
- A File Explorer preview with real file-picker access to files or folders the user explicitly selects.
- In-browser previews for images, PDFs, text files, audio, and video where supported.
- A taskbar button to restore minimized app windows and file previews.
- Live browser viewport, platform, language, and browser details.
- Dark/light themes, accent colors, and alternate desktop backgrounds.
- Responsive layouts for desktop, tablet, and mobile screens.

## What it does not do

Windows Horizon is a visual web experience, not a Windows operating system or native system optimizer. The 2048 puzzle runs inside the website. eFootball is not bundled or emulated: its launcher opens the official Steam listing or the installed Steam game using its app link. The FPS meter measures this page only, not other games. Graphics AI provides DLSS guidance but does not run an AI upscaler, inject into games, change Windows settings, edit the registry, alter drivers, or control hardware. The GitHub FPS project is an external Windows program and is not installed or launched by Horizon.

## Run locally with npm

1. Install Node.js 18 or newer.
2. Open PowerShell in this project folder.
3. Run `npm start`.
4. Open `http://127.0.0.1:4173` in your browser.

No `npm install` is required. The local server uses Node.js built-in modules only. Stop it with `Ctrl+C`. You can also open `index.html` directly, but `npm start` is the recommended local method.

## Desktop controls

- Drag a desktop shortcut to move it. Its position is saved in your browser.
- Double-click a shortcut to open its app.
- Drag an app window by its title bar.
- Resize an app window from its edge or corner.
- Use the window buttons to minimize, maximize, restore, or close it.
- Click the app's taskbar button to restore a minimized window.

Horizon is a website, not the Windows operating system. It recreates common desktop interactions but does not include every Windows feature or system-level capability.

## Publish with GitHub Pages

1. Open the repository Settings.
2. Go to Pages.
3. Confirm that the deployment source is set to the main branch and the root folder.
4. Save. GitHub Pages automatically publishes the static website. `npm start` is only for running it locally; GitHub Pages does not run that command.

## Technology

Plain HTML, CSS, and JavaScript. No framework, build system, external fonts, or third-party runtime dependencies.


## Horizon Browser

The desktop Browser app has an address/search bar, Google search, back/forward, reopen, and home controls. It opens websites in a new tab in the user's normal browser instead of trying to embed them in an iframe. This avoids blank pages caused by websites that block embedded viewing. GitHub Pages is a static website and cannot replace Chrome, Edge, or a full browser engine. If pop-ups are blocked, the Browser app displays a direct link to open the page.
