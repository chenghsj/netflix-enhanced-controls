import { EXTENSION_NAME } from '@/shared/extension-name'

export const guide = {
  title: 'How to change Netflix keyboard shortcuts and playback speed',
  description: `Remap the Netflix play key, hold Space for 2× speed, change the rewind interval and jump between subtitle lines with ${EXTENSION_NAME}.`,
  heading: 'How to change Netflix keyboard shortcuts',
  intro:
    'On a computer, Netflix already lets you press Space to pause and the arrow keys to seek. The extension lets you change those keys, choose how far to rewind and jump to the start of a subtitle.',
  home: 'Home',
  label: 'Netflix keyboard shortcut guide',
  overview: 'Default keys at a glance',
  action: 'Action',
  key: 'Default shortcut',
  rows: [
    ['Play or pause', 'Space'],
    ['Temporarily play at 2× speed', 'Hold Space'],
    ['Rewind or advance 10 seconds', '← / →'],
    ['Lower or raise playback speed', 'Shift + , / Shift + .'],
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
  try: 'Try the K key in the demo',
  native: 'Netflix’s built-in keyboard shortcuts',
  nativeUrl: 'https://help.netflix.com/en/node/24855',
} as const
