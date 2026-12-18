import { expect, it } from 'vitest'
import { alignSecondarySubtitleCues, secondarySubtitleCues } from './secondary-subtitle-cues'

const cue = (startMs: number, endMs: number, text: string) => ({ startMs, endMs, text })

it('keeps ruby base text and drops inline and referenced TTML readings and delimiters', () => {
  const xml = `<tt xmlns="http://www.w3.org/ns/ttml" xmlns:s="http://www.w3.org/ns/ttml#styling">
    <head><styling><style xml:id="reading" s:ruby="text"/><style xml:id="alias" style="reading"/></styling></head>
    <body><div><p begin="1s" end="2s">「<span s:ruby="container"><span s:ruby="base">漢字</span><span s:ruby="delimiter">（</span><span style="alias">かんじ</span><span s:ruby="delimiter">）</span></span>」<span s:ruby="container"><span s:ruby="baseContainer"><span s:ruby="base">雨</span></span><span s:ruby="textContainer"><span s:ruby="text">あめ</span></span></span></p></div></body></tt>`
  expect(secondarySubtitleCues(xml)).toEqual([cue(1000, 2000, '「漢字」雨')])
})

it('collapses XML indentation between words, keeping explicit breaks and inherited preserved newlines', () => {
  const xml = `<tt xmlns="http://www.w3.org/ns/ttml"><body xml:space="preserve"><div>
    <p begin="1s" end="2s" xml:space="default"><span>A </span>
      <span>word</span><br/>
      <span>B &amp; C</span></p>
    <p begin="2s" end="3s">One  &amp;  two

Three<span xml:space="default"> and
     three</span></p></div></body></tt>`
  expect(secondarySubtitleCues(xml)).toEqual([cue(1000, 2000, 'A word\nB & C'), cue(2000, 3000, 'One  &  two\n\nThree and three')])
})

it('decodes named and numeric WebVTT character references and leaves unknown ones intact', () => {
  const vtt = 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n&quot;It&#39;s&#x2019; &amp;lt; &apos;ok&apos;&quot; &bogus; &#0; &#xD800;'
  expect(secondarySubtitleCues(vtt)).toEqual([cue(1000, 2000, '"It\'s\u2019 &lt; \'ok\'" &bogus; &#0; &#xD800;')])
})

it('retains literal line breaks in legacy timedtext documents', () => {
  const xml = '<timedtext><p t="1000" d="1000">First\nSecond</p></timedtext>'
  expect(secondarySubtitleCues(xml)).toEqual([cue(1000, 2000, 'First\nSecond')])
})

it('syncs the outside edges of a split translation and preserves breaks and unpaired captions', () => {
  const source = [cue(1100, 2000, 'First'), cue(2120, 3250, 'Second'), cue(5000, 6000, 'Sign')]
  const primary = [cue(900, 3000, 'One longer sentence'), cue(7000, 8000, 'Another sentence')]
  expect(alignSecondarySubtitleCues(source, primary)).toEqual([
    cue(900, 2000, 'First'), cue(2120, 3000, 'Second'), cue(5000, 6000, 'Sign'),
  ])
  expect(alignSecondarySubtitleCues(primary, source)).toEqual([
    cue(1100, 3250, 'One longer sentence'), cue(7000, 8000, 'Another sentence'),
  ])
})

it('shifts both sides of a quick cut together, including simultaneous captions', () => {
  const source = [cue(920, 2450, 'First'), cue(2520, 3600, 'Second'), cue(2520, 3400, 'Overlapping sign')]
  const primary = [cue(1000, 2200, 'A'), cue(2280, 3600, 'B'), cue(2280, 3400, 'C')]
  expect(alignSecondarySubtitleCues(source, primary)).toEqual([
    cue(1000, 2200, 'First'), cue(2280, 3600, 'Second'), cue(2280, 3400, 'Overlapping sign'),
  ])
})

it('leaves ambiguous transitions, non-overlapping short cues and distant timings alone', () => {
  const source = [cue(1000, 2000, 'First'), cue(2100, 3000, 'Second'), cue(5100, 5150, 'Brief'), cue(8000, 8800, 'Distant')]
  const primary = [cue(1000, 2050, 'A'), cue(2050, 3000, 'B'), cue(5000, 5050, 'Other'), cue(8450, 9300, 'Other')]
  expect(alignSecondarySubtitleCues(source, primary)).toEqual(source)
})
