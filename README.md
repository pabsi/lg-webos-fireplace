# Fireplace for LG webOS

A tiny LG webOS TV app. It opens straight into a full-screen YouTube fireplace video, with sound, looping forever. No menus, no prompts.

## What's in this repo

| Path                       | What it is                                                                                                  |
| -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `app/`                     | The TV app, packaged as an `.ipk`. It handles the full-screen view, the remote keys and the saved video ID. |
| `docs/`                    | The hosted player, on GitHub Pages at `https://pabsi.github.io/lg-webos-fireplace/player.html?v=<ID>`.      |
| `.github/workflows/ci.yml` | Lint, build the `.ipk`, deploy `docs/` to Pages, publish a release.                                         |

Why the hosted player? YouTube refuses embeds that send no HTTP Referer (error 153), and a packaged app runs from `file://`, so it can't send one. The app embeds the hosted page, and the page embeds YouTube. The video ID stays on the TV and is passed in the URL, so changing videos never touches GitHub.

## Usage

| Remote key | Action                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------ |
| —          | On launch, plays the saved video (default `mSX3OyW9Rao`)                                   |
| **RED**    | Change video: type a YouTube ID or URL, then press **OK**. It's saved for future launches. |
| **BACK**   | Closes the popup, or exits the app                                                         |

## Install on the TV

Download the `.ipk` from [Releases](https://github.com/pabsi/lg-webos-fireplace/releases), or build it yourself (see below). Then:

- **webOS Dev Manager**: Apps → install the `.ipk`.
- **CLI** (TV in Developer Mode with Key Server on; the username is always `prisoner`):

  ```bash
  npm install -g @webos-tools/cli
  ares-setup-device -a tv -i "host=<TV_IP>" -i "port=9922" -i "username=prisoner"
  ares-novacom --device tv --getkey          # passphrase shown in the Developer Mode app
  ares-install --device tv com.fireplace.player_<version>_all.ipk
  ares-launch  --device tv com.fireplace.player
  ```

  Uninstall: `ares-install --device tv --remove com.fireplace.player`. Debug: `ares-inspect --device tv --app com.fireplace.player --open`.

Developer Mode sessions expire unless you extend them, and apps installed this way are removed when they do.

## Development

```bash
pre-commit install                 # lint, format and secret-scan on every commit
ares-package app -o dist           # build dist/com.fireplace.player_<version>_all.ipk
```

Shipped JavaScript must stay ES5 because older TVs run old browsers. ESLint enforces this.

**CI/CD** (`.github/workflows/ci.yml`):

- **Every PR and every push to `main`:** pre-commit checks, a secret scan of the full git history, and a build of the `.ipk`.
- **Merge to `main`:** also deploys `docs/` to GitHub Pages.
- **Releases:** a merge to `main` also creates release `v<version>` with the `.ipk` attached, but only if that version hasn't been released yet. To ship a new `.ipk`, bump `version` in `app/appinfo.json`.

GitHub Pages must use **Source: GitHub Actions** (repository Settings → Pages).

## Limitations

- The official YouTube embed can't turn ads off. Whether ads appear depends on the video.
- If the TV's browser blocks autoplay with sound, playback starts muted and unmutes on the next key press.
- If GitHub Pages is unreachable, the app shows a message and retries every 30 seconds.
