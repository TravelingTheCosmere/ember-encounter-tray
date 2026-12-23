# Ember Encounter Tray

Foundry VTT v14 (`14.371+`) module for the **Crucible** system and **Ember** setting.

The GM tray lists every party hero and each combatant in the active encounter. Each row shows a portrait, Health and Morale, defense and saves, and conditions, with buttons to target, ping, or open the sheet. The GM can request a group skill check or save, and can run party Recover or Rest through Crucible. Players see a read-only strip for their own party. The tray stays available during Group Move and Vistas, keeps party-token selection, and stays clear of the Ember & Crucible Toolkit dock at every placement and scale.

Author and publisher: [Greywolf Games](https://greywolfgames.net).

## Install

1. In Foundry, open **Add-on Modules → Install Module**.
2. Paste the manifest URL:

```
https://github.com/TravelingTheCosmere/ember-encounter-tray/releases/latest/download/module.json
```

3. Enable **Ember Encounter Tray** in a Crucible world.

Manual install: unzip `ember-encounter-tray.zip` into `Data/modules/ember-encounter-tray` so `module.json` sits in that folder.

This module can run alongside **ember-crucible-toolkit** v0.3.0. Settings and flags use the `ember-encounter-tray` namespace.

## Use

- Toggle the tray from the token scene controls or with **Shift+T**. The tray opens even when the Party actor has no members and there is no encounter.
- GM rows include target, ping, and open-sheet buttons.
- Player view is a read-only strip of the current party.
- Group skill and save requests, Recover, and Rest are GM-only and call Crucible.

## Settings

| Setting | Scope | Default | Purpose |
| --- | --- | --- | --- |
| Party and Encounter Tray | World | On | Enable the tray and party strip |
| Show Encounter Tray | Client | On | Show or hide the tray for this user |

## Development

```
npm run lint
npm test
npm run package
```

Tests cover tray rows, GM and player permissions, ApplicationV2 part rendering, dock clearance, the manifest, and zip packaging.

## Credits

- Author and publisher: [Greywolf Games](https://greywolfgames.net)
- Tray source: Ember & Crucible Toolkit v0.2.0 Party and Encounter Tray
- Built for Crucible and Ember. This module does not bundle Crucible, Ember, or Foundry proprietary art.

## License

MIT. Copyright (c) 2026 Greywolf Games. See `LICENSE` and `THIRD_PARTY_NOTICES.md`.
