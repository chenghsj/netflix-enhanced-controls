import { EXTENSION_NAME } from '@/shared/extension-name'

const keyboard = {
  path: '/keyboard-shortcuts/',
  title: 'Netflix keyboard shortcuts and how to change them',
  description:
    `See the default Netflix shortcuts, remap Space to K, rewind five seconds at a time and replay a subtitle with ${EXTENSION_NAME}.`,
  heading: 'How to change Netflix keyboard shortcuts',
  intro:
    `On a computer, Netflix lets you press Space to pause, F for fullscreen and the arrow keys to skip 10 seconds. With ${EXTENSION_NAME}, you can reassign those keys and choose how far to jump.`,
  label: 'Netflix keyboard shortcuts',
  short: 'Every default key, how to change one and how to set the length of a jump.',
  overview: 'Default shortcuts in the extension',
  rows: [
    ['Play or pause', 'Space'],
    ['Temporarily play at 2× speed', 'Hold Space'],
    ['Rewind or advance 10 seconds', '← / →'],
    ['Lower or raise playback speed', 'Shift + , / Shift + .'],
    ['Step back or forward one frame', ', / .'],
    ['Skip a visible intro', 'S'],
    ['Previous or next episode', 'Shift + P / Shift + N'],
    ['Show or hide subtitles', 'C'],
    ['Jump to the previous or next subtitle¹', 'A / D'],
    ['Open Picture-in-Picture with subtitles²', 'P'],
  ],
  notes: '¹ Enable sentence navigation first. ² Available on desktop Chrome and Edge 116 or later.',
  sections: [
    [
      'remap',
      'Change the play key from Space to K',
      [
        'Install the extension for your desktop browser. Open a Netflix video or refresh the player if it was already open.',
        'Open the extension from the browser toolbar. Choose Open settings, then select Playback and edit Play / Pause.',
        'Record K and select Save. Click the video to focus it. Tap K to pause or resume, or hold it for temporary 2× playback. Release K to restore the previous speed and playback state.',
      ],
    ],
    [
      'rewind',
      'Change how far the arrow keys rewind and advance',
      [
        'Open Seeking and navigation in the extension settings. Edit the forward and rewind pair and choose an interval from 1 to 300 seconds.',
        'For example, set the interval to 5 seconds to review a short exchange. Save, return to the player and press the left arrow once to try it.',
      ],
    ],
    [
      'subtitles',
      'Replay dialogue from the start of a subtitle',
      [
        'In the extension settings, open Subtitles, then Sentence jumps and replay. Enable it and allow subtitle website access if prompted.',
        'Select a subtitle track in Netflix and leave subtitles on. Press A for the previous line or D for the next line. Both keys keep the current playing or paused state.',
        'To hear the current line again, enable Replay current subtitle and assign a key. One press seeks to the start of that line and resumes playback.',
      ],
    ],
  ],
} as const

const speed = {
  path: '/playback-speed/',
  title: 'How to watch Netflix at 2× speed with keyboard shortcuts',
  description:
    `Hold Space to speed through a scene, set a shortcut for continuous 2× playback or change the speed step in ${EXTENSION_NAME}.`,
  heading: 'How to watch Netflix at 2× speed',
  label: 'Netflix playback speed',
  short: 'Hold a key for one scene, or keep a faster speed for the whole episode.',
  intro:
    `Hold Space to play a scene at 2×. To keep watching at double speed without holding a key, start at 1×, hold Shift and tap the period key four times. Both methods use the default shortcuts in ${EXTENSION_NAME} for desktop browsers.`,
  overview: 'Playback speed shortcuts',
  rows: [
    ['Play at 2× until you release the key', 'Hold Space'],
    ['Increase speed by 0.25×', 'Shift + .'],
    ['Decrease speed by 0.25×', 'Shift + ,'],
    ['Reset to normal speed (1×)', 'Shift + /'],
    ['Switch to your preferred speed (initially 1.5×)', 'Shift + Quote'],
  ],
  notes: 'Quote is the apostrophe key on a US keyboard. Check the extension popup for your saved keys.',
  sections: [
    [
      'hold',
      'Speed through one scene',
      [
        'Click the Netflix video, then hold the Play / Pause key for about a quarter of a second. If you changed Space to K, hold K instead.',
        'Release the key to restore your previous speed. If you started from a paused frame, the video pauses again.',
        'To change the temporary speed, open the extension settings, select Playback and edit Hold under Play / Pause.',
      ],
    ],
    [
      'preferred',
      'Set a single key for continuous 2× playback',
      [
        'Open Playback speed in the extension settings. Edit Set preferred speed, choose 2× and record a shortcut.',
        'To keep your existing 1.5× key, use Add preferred speed for the new shortcut instead.',
        'Save, click the video and press your shortcut once. Press Shift + / to return to normal speed.',
      ],
    ],
    [
      'range',
      'Change the speed limit or step',
      [
        'Open Playback speed and find Range and step. The default upper limit for Increase speed is 3×. You can raise it to 5×.',
        'For finer control, set the step to 0.1×. Starting at 1×, press Increase speed three times to reach 1.3×.',
      ],
    ],
  ],
} as const

const dual = {
  path: '/dual-subtitles/',
  title: 'Netflix dual subtitles | Watch in two languages at once',
  description:
    'Show two Netflix subtitle languages at once. Choose a second track, move it above or below the first and toggle it with Shift + B.',
  heading: 'How to watch Netflix with dual subtitles',
  label: 'Netflix dual subtitles',
  short: 'Read two languages at once, with the second line above or below the first.',
  intro:
    `Choose your first language in Netflix and your second in ${EXTENSION_NAME} 0.8.0 or later. Both tracks come from Netflix, so the title needs to offer both languages.`,
  overview: 'Subtitle shortcuts',
  rows: [
    ['Show or hide the saved second language', 'Shift + B'],
    ['Turn Netflix subtitles on or off', 'C'],
    ['Cycle the primary subtitle background', 'Shift + V'],
  ],
  notes: 'Dual subtitles start off. Choose a second language before using Shift + B.',
  sections: [
    [
      'setup',
      'Show two languages at once',
      [
        'Start an episode and select a subtitle language in Netflix. For example, choose Spanish to follow the original dialogue.',
        'Open the extension from the toolbar, select Subtitles and turn on Dual subtitles below Favorite subtitles.',
        'Choose a different track, such as English, from the list for this episode. Allow subtitle access if prompted. The second language appears above the first by default.',
      ],
    ],
    [
      'appearance',
      'Move or resize the second line',
      [
        'In the extension settings, open Subtitles and select the pencil beside the secondary subtitle. Choose above or below, adjust the size or background opacity, then save.',
        'To practice listening, hide the translation with Shift + B and press it again to check what you heard. Choosing Off in the language list clears the saved language.',
      ],
    ],
    [
      'missing',
      'Why is only one language showing?',
      [
        'Check that Netflix subtitles are on. Open the extension while the episode is playing and look for a second track available for this title. The extension cannot translate a missing track.',
        'If you declined access, turn on Dual subtitles again to retry. If the switch works but Shift + B does nothing, open the Dual subtitle shortcut in settings. If Shift + B already belonged to another shortcut before an upgrade, the extension leaves this one unassigned.',
      ],
    ],
  ],
} as const

const pip = {
  path: '/picture-in-picture-subtitles/',
  title: 'How to keep Netflix subtitles in Picture-in-Picture',
  description:
    'Press P to open Netflix Picture-in-Picture with subtitles in Chrome or Edge. Adjust caption size and restore missing subtitles in the floating player.',
  heading: 'How to keep Netflix subtitles in Picture-in-Picture',
  label: 'Picture-in-Picture with subtitles',
  short: 'Keep watching, captions included, while you use another window.',
  intro:
    `In desktop Chrome or Edge 116 or later, turn on Netflix subtitles and press P with ${EXTENSION_NAME} installed. The extension opens a floating player that shows the captions from your Netflix tab.`,
  overview: 'Floating player shortcuts',
  rows: [
    ['Open or close Picture-in-Picture', 'P'],
    ['Show or hide subtitles', 'C'],
    ['Cycle subtitle size', 'Shift + C'],
    ['Mute or unmute', 'M'],
  ],
  notes: 'Firefox uses its own Picture-in-Picture player. The extension’s floating player and its subtitle controls are unavailable there. Chrome and Edge 111 to 115 can run the extension, but P cannot open the floating player.',
  sections: [
    [
      'open',
      'Open the floating player',
      [
        'Refresh your Netflix tab if you just installed the extension. Select a subtitle track and check that you can see dialogue in the main player.',
        'Click the video and press P. Keep the Netflix tab open while you work in another window. Drag a corner of the floating window to resize it.',
        'Press P again to return to the tab. When Netflix switches episodes, open the floating player again for the new episode.',
      ],
    ],
    [
      'readability',
      'Make small captions easier to read',
      [
        'Focus the floating window and press Shift + C to cycle subtitle sizes. The first press takes the default size from 100% to 125%.',
        'Move the pointer over the video to reveal the controls. Open the subtitle menu and increase the background opacity for bright scenes. The floating player remembers its own settings.',
      ],
    ],
    [
      'missing',
      'What to check if subtitles disappear',
      [
        'Close the floating window and check the subtitle language on Netflix. Use the extension’s P shortcut to reopen the video instead of the browser’s own Picture-in-Picture button.',
        'If P does nothing, check the saved Picture-in-Picture key under Playback in the extension popup. Upgrades keep any key you changed earlier, so yours may not be P.',
      ],
    ],
  ],
} as const

export const guides = { guide: keyboard, speed, dual, pip }
export type GuideKey = keyof typeof guides
