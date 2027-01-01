# Changelog

## Unreleased

- Holding an arrow key or a spinner button in the popup’s dual subtitle size and background fields saves the final value when you release it. Before, Chrome could stop saving any setting for about a minute.
- Scrolling over these fields no longer changes their values.
- Holding `C` switches subtitles once.
- Firefox no longer shows a compatibility warning only because Picture-in-Picture is unavailable there.
- On Chrome and Edge, play, pause and other commands work again when the extension has to use its backup connection to the Netflix player.
- Messages about failed playback commands appear in your interface language.

## v0.8.1

- `Shift + N` and `Shift + P` change episodes while the Netflix player controls are hidden. They no longer report the episode as unavailable in that state.
- During playback, `S` skips an intro, recap or credits on the first press while the controls are hidden. It waits up to 1.5 seconds for Netflix to show its skip button, and pressing another shortcut cancels the wait.
- Skip intro and automatic skipping also look for Spanish, Portuguese, French, German and Indonesian labels on Netflix’s intro and recap buttons.
- The secondary subtitle shows quotation marks, apostrophes and other special characters instead of codes such as `&quot;` and `&#39;`.
- Netflix tabs load less extension code, and Auto next episode checks for the next-episode button only while an end card is on the page.

## v0.8.0

- Firefox Desktop now requires version 142 or later. Chrome and Edge still require version 111 or later.
- The extension is now called Netflix Enhanced Controls. Your shortcuts, settings and existing backups still work.
- Display a second Netflix subtitle track above or below the primary one. Turn on **Dual subtitles** in the popup or Options, choose a language and allow access if prompted. Dual subtitles start off. Press `Shift + B` to show or hide the saved language.
- Adjust the secondary language, position, size and background in the popup or with the pencil in Options. Changes in the popup save immediately. The secondary subtitle and its shortcut have separate reset buttons. **Reset general shortcuts** resets both rows and keeps favorite languages and sentence shortcuts.
- Open **What’s new** below **User guide** in Settings to search recent updates in your language and jump to the relevant setting. Reading an announcement in the popup or What’s new clears its reminder.
- Press `Shift + V` to cycle primary subtitle background opacity through 0%, 55% and 80%. Regular playback and Picture-in-Picture remember their selections separately.
- In Settings → Subtitles, use the pencil beside Cycle subtitle background to change the keys, add your own percentages and drag to reorder. Choose two to six values from 0% to 100%.
- The Picture-in-Picture subtitle menu uses the percentages and order from your subtitle size and background shortcuts. It updates while the window is open.
- Both `Shift + V` and `Shift + B` start enabled. If an enabled shortcut already uses either key, it keeps that key and only the conflicting new shortcut starts disabled.
- The same backup file works in v0.7.5 and v0.8.0. Version 0.7.5 restores shared settings and uses a preset for custom PiP opacity. Version 0.8.0 also restores primary subtitle backgrounds, the secondary language, appearance, display state and shortcut.
- Choosing Translucent in v0.7.5 now syncs 55% to v0.8.0 even when intermediate changes are missing. A theme-only edit preserves the exact custom opacity.
- An updated device remembers your final PiP background choice when you switch away and back to the same preset offline.

## v0.7.5

- Start typing as soon as the toolbar popup opens. When saved settings arrive, the popup shows the matching shortcuts and their assigned keys.
- If settings cannot be read, the popup and settings page offer a Retry button. Retrying in the popup keeps your search text.
- The Other products menu and Compatibility dialog now have opaque backgrounds in light and dark mode while popup settings load.

## v0.7.4

- Previous, Next and Replay reuse loaded subtitle timings with fewer player lookups when Netflix provides the track’s status directly.
- Turning subtitles off while timings load cancels the pending jump. If subtitles turn off during a Replay seek, playback stays paused. Both checks handle changes reported only in Netflix’s internal track catalogue.

## v0.7.3

- Repeated Previous and Next subtitle presses now move one cue per press, including while subtitles load. Just before a new cue starts, Next jumps to it and Replay returns to the most recently started cue.
- Adjusting the volume preserves queued subtitle jumps and their loading indicator. Dragging the timeline in the player or Picture-in-Picture cancels pending jumps and replay. A shortcut pressed after the drag works from the new position.
- After switching subtitle languages, the next shortcut uses the newly selected track even if the previous one is still loading. Subtitle navigation checks the episode when tracks share an ID and respects the Off selection when Netflix returns a forced narrative track.

## v0.7.2

- Change the interface language, style, theme and playback preferences directly in the toolbar popup. Search for a setting to edit it in the results, or open Backup and restore from the popup menu.
- The popup navigation menu closes before the selector changes width when switching between shortcuts and settings.
- View the current playback speed limits and adjustment amount in the popup. Search by name or by the displayed value, such as `0.35×`.
- Undo edits restores the values a shortcut editor opened with, including subtitle sizes, cycle order and additional keys. It also recognizes a changed character when recording the same physical key on a different keyboard layout.

## v0.7.1

- Added Spanish, Brazilian Portuguese, French, German and Indonesian. The extension now has ten interface languages across Settings, the toolbar popup, the user guide and playback controls. Use automatic browser language detection or choose a language in Settings.
- Find settings, shortcuts and help in all ten languages. Search also matches words typed without Latin accents.
- Fixed shortcut labels for characters recorded on other keyboard layouts, including `;` on French AZERTY and `ß` on German QWERTZ. Shortcuts continue to use the recorded physical key position.

## v0.7.0

### Shortcuts

- Assign up to three keys per action. Options checks each key for conflicts. The popup, search, sync and backups include every saved key.
- Assign media track keys alongside regular episode shortcuts. Record supported media, volume, browser navigation and Caps Lock keys when the browser delivers them. Browser Media Session controls support configured play, pause, stop, seek and track actions. A physical press that arrives through both paths runs once.
- Step frames, change episodes, cycle subtitle sizes or languages, and switch audio tracks. Add custom forward and rewind pairs, percentage jumps and preferred-speed shortcuts. The episode picker waits briefly for Netflix to make its controls available.
- Set built-in and custom seek intervals from 1 to 300 seconds. Playback speed limits, preferred speeds, speed adjustments and hold speed can reach `5x`.

### Playback and settings

- Cycle through your favorite subtitle languages and audio tracks. Regional favorites can match a track with the same language and no region tag. Standard audio and Audio Description have separate favorites.
- Jump to the adjacent subtitle while paused. Previous-subtitle navigation handles gaps between cues and refreshes Netflix's subtitle display after seeking. On Chrome and Edge, Picture-in-Picture keeps separate lines of subtitles readable above its controls.
- Choose whether to skip intros or recaps, advance automatically to the next episode, or hide Netflix's pause overlay. Find these controls in Playback preferences.
- Browse the searchable Options guide in all five interface languages, including a list of supported special keys. The toolbar popup opens with search focused. Options and the popup include a Report an issue link. Backup and restore has a confirmed Restore defaults action.

### Upgrading from v0.6.8

- The new defaults are `Shift+P` for Previous episode, `Shift+N` for Next episode and `P` for Picture-in-Picture. Upgrades preserve saved keys. If an enabled Picture-in-Picture shortcut already uses `Shift+P`, choose a different key for Previous episode or reassign the key in Options.
- Older saved seek intervals above 300 seconds become 300 seconds. They keep their assigned keys and enabled state. Settings schema v33 adds multiple keys per action and can recover additional keys when an older beta syncs settings.
- This release requires Chrome 111+, Edge 111+ or Firefox Desktop 128+. Picture-in-Picture with subtitles requires Chrome or Edge 116+.

## Release notes

The release workflow publishes these notes with commits since the previous stable release. Prereleases use the previous version tag.

Use `npm run changelog -- --tag v0.1.0 --output release-notes.md` to preview release notes locally after the repository has tags.
