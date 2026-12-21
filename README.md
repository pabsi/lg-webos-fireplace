# Fireplace for LG webOS

A tiny LG webOS TV app. It opens straight into a full-screen YouTube fireplace video, with sound, looping forever. No menus, no prompts.

## What's in this repo

| Path       | What it is                                                                                                  |
| ---------- | ----------------------------------------------------------------------------------------------------------- |
| `app/`     | The TV app, packaged as an `.ipk`. It handles the full-screen view, the remote keys and the saved video ID. |
| `docs/`    | The hosted player, on GitHub Pages at `https://pabsi.github.io/lg-webos-fireplace/player.html?v=<ID>`.      |
| `.github/` | CI, publishing (Pages and releases), Dependabot and its auto-merge.                                         |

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

## Home Assistant

You can start the app from Home Assistant with the [LG webOS TV integration](https://www.home-assistant.io/integrations/webostv/). Its [`webostv.command`](https://www.home-assistant.io/actions/webostv.command/) action sends a raw webOS command. `system.launcher/launch` with an app `id` is the call the underlying library makes to launch apps ([aiowebostv](https://github.com/home-assistant-libs/aiowebostv/blob/main/aiowebostv/webos_client.py)):

```yaml
action: webostv.command
target:
  entity_id: media_player.lg_webos_tv # your TV entity
data:
  command: system.launcher/launch
  payload:
    id: com.fireplace.player
```

If **Fireplace** shows up in the TV entity's `source_list` attribute, `media_player.select_source` with `source: Fireplace` does the same thing.

Example automation: turn the TV on at 20:00 and start the fireplace. `media_player.turn_on` only works once you've set up the integration's [turn-on automation](https://www.home-assistant.io/integrations/webostv/), usually with Wake-on-LAN.

```yaml
alias: Fireplace at 20:00
triggers:
  - trigger: time
    at: '20:00:00'
actions:
  - action: media_player.turn_on
    target:
      entity_id: media_player.lg_webos_tv
  - wait_template: "{{ states('media_player.lg_webos_tv') not in ['off', 'unavailable'] }}"
    timeout: '00:01:00'
    continue_on_timeout: false
  - action: webostv.command
    target:
      entity_id: media_player.lg_webos_tv
    data:
      command: system.launcher/launch
      payload:
        id: com.fireplace.player
```

## Development

```bash
pre-commit install                 # lint, format and secret-scan on every commit
ares-package app -o dist           # build dist/com.fireplace.player_<version>_all.ipk
```

Shipped JavaScript must stay ES5 because older TVs run old browsers. ESLint enforces this.

**CI/CD** (`.github/workflows/`):

| Workflow                    | When                 | What                                                                                                                     |
| --------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `ci.yml`                    | Every PR             | pre-commit checks, a secret scan of the full git history, and a build of the `.ipk`                                      |
| `publish.yml`               | Every push to `main` | Runs CI, deploys `docs/` to GitHub Pages, and releases `v<version>` (the `.ipk` plus its SHA-256) if that version is new |
| `dependabot-auto-merge.yml` | Dependabot PRs       | Runs CI, then squash-merges minor and patch updates. Starts `publish.yml` if `app/` or `docs/` changed                   |

To ship a new `.ipk`, bump `version` in `app/appinfo.json`. Dependabot keeps the GitHub Actions and pre-commit hooks up to date (`.github/dependabot.yml`), waiting 7 days before proposing a new version. CodeQL scans the code using GitHub's default setup.

GitHub Pages must use **Source: GitHub Actions** (repository Settings → Pages).

## Limitations

- The official YouTube embed can't turn ads off. Whether ads appear depends on the video.
- If the TV's browser blocks autoplay with sound, playback starts muted and unmutes on the next key press.
- If GitHub Pages is unreachable, the app shows a message and retries every 30 seconds.
- If playback stops moving forward for 3 minutes (a network drop or stuck buffering), the player reloads itself.
- The TV's own energy-saving settings may switch it off after hours without a remote key press. If you leave the fireplace running, check the TV's auto power-off setting.
