# Changelog

## 0.1.2

- Wrap the tray Handlebars part in a single root element so ApplicationV2 can render it.
- Use the module-relative template path `modules/ember-encounter-tray/templates/party/tray.hbs`.
- List encounter combatants from actor IDs when the canvas scene is unavailable.

## 0.1.1

- Keep the tray open when there are no party members or encounter combatants, and show an empty-state message.
- Show the scene-control toggle state whether the tray is open or closed.
- Read party membership from Crucible's Party group actor (`system.members` / `system.actors`) and from the toolkit party data when present.
- Match Ember & Crucible Toolkit compatibility: Foundry minimum 14.371, verified 14.

## 0.1.0

- Port the Party and Encounter Tray from Ember & Crucible Toolkit v0.2.0 into a standalone Foundry VTT v13 module.
- Add a scene control button and Shift+T keybinding to show or hide the tray.
- Keep GM encounter rows, player read-only party strip, group skill and save requests, and party Recover and Rest.
- Use the `ember-encounter-tray` settings and flags namespace so the module can run beside ember-crucible-toolkit v0.3.0.
- Keep the tray mounted during Group Move and Vistas and clear of the toolkit dock at every placement and scale.
- Credit Greywolf Games as author and publisher.
