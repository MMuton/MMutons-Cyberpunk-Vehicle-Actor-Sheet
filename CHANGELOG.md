## 2.7
- Updated to Foundry V13. This version no longer runs on V12.
- Fire modes on mounted weapons are now labeled (Aimed Shot, Autofire, Suppressive Fire).
- Fixed mounted weapons rolling normal damage when Autofire or Aimed was selected.
- Fixed seat stat mods being applied twice when two GMs are online.
- Items now leave the vehicle only when another sheet takes them, and they bring their loaded ammo and attachments along.
- Containers from the Weight System bring their contents along when moved in or out of a vehicle, and a filled one no longer merges with a container of the same name.
- Selecting Autofire on a mounted weapon switches the vehicle token's DV ruler to the autofire table, if the ruler is on.
- Rolls that fail now show a message instead of doing nothing. If the occupant is missing the weapon's skill, the message names it.
- Fixed upgrades without a description showing "[object Object]".
- Fixed position and template names that contain quotation marks.
New feature: Demon occupants
- Demon actors can now be seated in positions. A seated Demon uses its Combat Number in place of STAT + Skill for every skill check and weapon attack so you can put a Demon in charge of turrets etc.
- Seat bonuses and penalties still apply to Demons: the add/subtract STAT mod the roll would normally use (REF for ranged attacks, DEX for melee, the skill's own STAT for skill checks) is added to the roll as a modifier. Override (`=`) mods don't apply to Demons.
- The occupant card shows a Demon's REZ and Combat Number instead of HP.

## 2.6.1
- Fixed a critical bug where stat modifier effects sometimes getting stuck on an occupant after they leave the vehicle.
- Fixed the "Preserve GM-set Permissions" setting: when enabled it now only ever raises access and never downgrades it (previously it could still wipe permissions, including manually-set ones, when a player wasn't in a seat).
- Added actual support for custom themes.

## 2.6
- Fixed the issues with the module not working with custom themes. (I think?)
- Added a compatability setting for the Rideable module. With it enabled, when someone mounts a rideable token that uses the VAS sheet, a dialogue asking where they want to sit opens up. Dismounting also removed the token from the seat.
- Stat Mods now support an override modifier, alongside the existing add/subtract modifiers. Use `=` to set a stat to a fixed value. (e.g. BODY=12, especially useful for ACPA's and Linear Frames!)

## 2.5
New feature: Templates (Idea by LT-ATLAS on Discord)
- You can now create position templates to set up vehicles faster!
- There 10 templates by default that you can use, edit or remove. (Back Seat, Cockpit, Co-Pilot, Driver's Seat,Gunner, Helm, Passenger Seat, Port Side, Starboard Side, Turret)

## 2.4
- You can now toggle an option in the settings that prevents losing permissions on an actor.
- There is now a info tab to take notes and write details about the vehicle.
- You can now set up bonuses and penalties per seat, which is managed by an Active Effect created in the occupant's sheet. (Edge-case warning, if you delete an unlinked token from the canvas without removing the occupant, the AE can get stuck. But don't worry, a hard-refresh cleans up all orphaned effects)

## 2.3
-Fixed VAS not appearing on Mook sheets.

## 2.2
- Removed redundant auto-detect vehicle upgrade code.

## 2.1
- Added non-English skill name matching.

## 2.0
- Initial release.