/** Browser-accessible caption documents only. Never decrypt media or fetch arbitrary URLs. */
export const MAX_SUBTITLE_BYTES = 2_000_000;
export const MAX_SUBTITLE_CUES = 10_000;
export const MAX_SUBTITLE_CHARS = 500_000;

export type SubtitleDocument = { text: string; language: string };

export function subtitleClockMs(
  value: string,
  frameRate = 30,
  tickRate = 1,
  subFrameRate = 1,
): number | null {
  const raw = value.trim();
  const clock = raw.match(/^(\d+):([0-5]\d):([0-5]\d)(?:[.,](\d+)|:(\d+)(?:\.(\d+))?)?$/);
  if (clock) {
    const base = ((Number(clock[1]) * 60 + Number(clock[2])) * 60 + Number(clock[3])) * 1000;
    let extra = 0;
    if (clock[4] !== undefined) {
      // TTML fractions can have more than three digits; 00:00:01.234567
      // represents 1234.567 ms, not an invalid clock expression.
      extra = Number("0." + clock[4]) * 1000;
    } else if (clock[5] !== undefined) {
      if (
        !Number.isFinite(frameRate) ||
        frameRate <= 0 ||
        !Number.isFinite(subFrameRate) ||
        subFrameRate <= 0
      )
        return null;
      const frame =
        Number(clock[5]) + (clock[6] === undefined ? 0 : Number(clock[6]) / subFrameRate);
      extra = (frame / frameRate) * 1000;
    }
    const result = base + extra;
    return Number.isFinite(result) && result >= 0 ? Math.round(result) : null;
  }

  const offset = raw.match(/^(\d+(?:\.\d+)?)(ms|s|m|h|f|t)$/);
  if (!offset) return null;
  const amount = Number(offset[1]);
  const scale: Record<string, number> = {
    ms: 1,
    s: 1000,
    m: 60_000,
    h: 3_600_000,
    f: 1000 / frameRate,
    t: 1000 / tickRate,
  };
  const result = amount * scale[offset[2]];
  return Number.isFinite(result) && result >= 0 ? Math.round(result) : null;
}

export function formatVttClock(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  return (
    String(Math.floor(seconds / 3600)).padStart(2, "0") +
    ":" +
    String(Math.floor(seconds / 60) % 60).padStart(2, "0") +
    ":" +
    String(seconds % 60).padStart(2, "0") +
    "." +
    String(ms % 1000).padStart(3, "0")
  );
}

export type SubtitleTiming = { startMs: number; endMs: number }
export type SubtitleCue = SubtitleTiming & { text: string }

export function readWebVttCues(input: string, decodeText: (text: string) => string): SubtitleCue[] {
  const parseTimestamp = (raw: string) => {
    const match = raw.trim().match(/^(?:(\d+):)?([0-5]?\d):([0-5]\d)\.(\d{3})$/)
    return match ? ((Number(match[1] ?? 0) * 60 + Number(match[2])) * 60 + Number(match[3])) * 1000 + Number(match[4]) : null
  }
  return input.replace(/\r\n?/g, '\n').split(/\n[ \t]*\n/).flatMap(block => {
    const lines = block.trim().split('\n')
    if (/^(?:WEBVTT|NOTE|STYLE|REGION)(?:\s|$)/.test(lines[0])) return []
    const timingLine = lines[0].includes('-->') ? 0 : lines[1]?.includes('-->') ? 1 : -1
    if (timingLine < 0) return []
    const [start, end] = lines[timingLine].split('-->')
    const startMs = parseTimestamp(start)
    const endMs = parseTimestamp(end?.trim().split(/\s+/)[0] ?? '')
    const text = decodeText(lines.slice(timingLine + 1).join('\n')).trim()
    return startMs !== null && endMs !== null && endMs > startMs && text
      ? [{ startMs, endMs, text }]
      : []
  })
}

export function normalizedVttCues(
  cues: readonly { startMs: number; endMs: number; text: string }[],
): string {
  let size = 0;
  if (cues.length === 0 || cues.length > MAX_SUBTITLE_CUES)
    throw new Error("No usable subtitle cues or too many cues.");
  const lines: string[] = ["WEBVTT", ""];
  for (const cue of cues) {
    const text = cue.text
      .replace(/\r/g, "")
      .replace(/[\t ]+/g, " ")
      // TTML indentation next to <br/> must not create a WebVTT cue separator.
      .replace(/[ \t]*\n[\n \t]*/g, "\n")
      .trim();
    if (!text || cue.startMs < 0 || cue.endMs <= cue.startMs) continue;
    size += text.length;
    if (size > MAX_SUBTITLE_CHARS)
      throw new Error("Subtitle text is too long. Select a shorter video.");
    lines.push(
      formatVttClock(Math.round(cue.startMs)) + " --> " + formatVttClock(Math.round(cue.endMs)),
      text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;"),
      "",
    );
  }
  if (lines.length <= 2) throw new Error("No usable subtitle cues were found.");
  return lines.join("\n");
}

const xmlNamespace = "http://www.w3.org/XML/1998/namespace";
const stylingNamespace = "http://www.w3.org/ns/ttml#styling";

function ttmlRubyRoles(xml: Document) {
  const styles = new Map<string, Element>();
  for (const style of xml.getElementsByTagNameNS("*", "style")) {
    const id = style.getAttributeNS(xmlNamespace, "id");
    if (id) styles.set(id, style);
  }
  const resolved = new Map<Element, string | null>();
  function role(element: Element): string | null {
    const inline = element.getAttributeNS(stylingNamespace, "ruby");
    if (inline !== null) return inline;
    const references = element.getAttribute("style");
    if (!references) return null;
    // Later style references take precedence. Mark the style before descent
    // so a cycle in a malformed document cannot recurse indefinitely.
    for (const id of references.trim().split(/\s+/).reverse()) {
      const style = styles.get(id);
      if (!style) continue;
      if (!resolved.has(style)) {
        resolved.set(style, null);
        resolved.set(style, role(style));
      }
      const value = resolved.get(style);
      if (value) return value;
    }
    return null;
  }
  return role;
}

function xmlText(paragraph: Element, preserveSpace: boolean, rubyRole: (element: Element) => string | null): string {
  let text = "";
  let pendingSpace = false;
  function append(value: string) {
    if (!value) return;
    if (pendingSpace && text && !/[ \t\n]$/.test(text) && !/^[ \t\n]/.test(value)) text += " ";
    pendingSpace = false;
    text += value;
  }
  function visit(element: Element, preserve: boolean) {
    const space = element.getAttributeNS(xmlNamespace, "space");
    if (space) preserve = space === "preserve";
    const role = element.localName === "span" ? rubyRole(element) : null;
    if (role === "text" || role === "textContainer" || role === "delimiter") return;
    if (element.localName === "br") {
      pendingSpace = false;
      text += "\n";
      return;
    }
    for (const node of element.childNodes) {
      if (node.nodeType === 1) {
        visit(node as Element, preserve);
      } else if (node.nodeType === 3 || node.nodeType === 4) {
        const value = node.nodeValue ?? "";
        if ((role === "container" || role === "baseContainer") && !value.trim()) continue;
        if (preserve) append(value);
        else {
          const folded = value.replace(/[ \t\r\n]+/g, " ");
          if (folded.startsWith(" ")) pendingSpace = true;
          append(folded.replace(/^ | $/g, ""));
          if (folded.endsWith(" ")) pendingSpace = true;
        }
      }
    }
  }
  visit(paragraph, preserveSpace);
  return text;
}

function readNetflixTimedText(
  input: string,
  parseXml: (input: string) => Document = text =>
    new DOMParser().parseFromString(text, "application/xml"),
): string | SubtitleCue[] {
  if (input.length > MAX_SUBTITLE_BYTES)
    throw new Error("Subtitle document exceeds the size limit.");
  const body = input.trim().replace(/^\uFEFF/, "");
  if (/^WEBVTT(?:\s|$)/.test(body)) return body;
  if (!body.startsWith("<"))
    throw new Error("Netflix did not return a supported subtitle document.");
  const xml = parseXml(body);
  if (xml.getElementsByTagName("parsererror").length)
    throw new Error("Netflix subtitle XML is invalid.");
  const root = xml.documentElement;
  if (!root || !["tt", "timedtext"].includes(root.localName)) {
    throw new Error("Netflix returned an unsupported subtitle XML format.");
  }
  // Respect TTML timing parameters rather than assuming each <p> contains
  // an hh:mm:ss.mmm clock. Netflix can deliver fractional seconds, frame and
  // tick offsets, and timed paragraphs relative to their ancestor containers.
  const ttmlParameterNamespace = "http://www.w3.org/ns/ttml#parameter";
  const rootParameter = (name: string): string | null =>
    root.getAttributeNS?.(ttmlParameterNamespace, name) ??
    root.getAttribute("ttp:" + name) ??
    root.getAttribute(name);
  const baseRateRaw = rootParameter("frameRate");
  const baseRate = Number(baseRateRaw ?? 30);
  const multiplierRaw = rootParameter("frameRateMultiplier") ?? "1 1";
  const multiplierMatch = multiplierRaw.trim().match(/^(\d+)\s+(\d+)$/);
  const multiplier =
    multiplierMatch && Number(multiplierMatch[2]) > 0
      ? Number(multiplierMatch[1]) / Number(multiplierMatch[2])
      : 1;
  const frameRate =
    Number.isFinite(baseRate * multiplier) && baseRate * multiplier > 0
      ? baseRate * multiplier
      : 30;
  const subFrameRateRaw = Number(rootParameter("subFrameRate") ?? 1);
  const subFrameRate =
    Number.isFinite(subFrameRateRaw) && subFrameRateRaw > 0 ? subFrameRateRaw : 1;
  const tickRateRaw = rootParameter("tickRate");
  const computedTickRate =
    tickRateRaw === null
      ? baseRateRaw === null
        ? 1
        : frameRate * subFrameRate
      : Number(tickRateRaw);
  const tickRate = Number.isFinite(computedTickRate) && computedTickRate > 0 ? computedTickRate : 1;
  const parseTime = (expression: string | null): number | null =>
    subtitleClockMs(expression ?? "", frameRate, tickRate, subFrameRate);

  const cues: SubtitleCue[] = [];
  const rubyRole = ttmlRubyRoles(xml);
  const rootSpace = root.getAttributeNS(xmlNamespace, "space") ?? (root.localName === "timedtext" ? "preserve" : "default");
  let size = 0;
  const paragraphs = Array.from(xml.getElementsByTagNameNS("*", "p"));
  if (!paragraphs.length)
    throw new Error("Netflix subtitle XML contains no timed-text paragraphs.");
  for (const paragraph of paragraphs) {
    // TTML begin/end are relative to the enclosing time container. Account
    // for nested <body>/<div> offsets without inventing missing cue timings.
    let parentOffset = 0;
    let validParent = true;
    let preserveSpace = rootSpace === "preserve";
    const ancestors: Element[] = [];
    for (
      let parent = paragraph.parentElement;
      parent && parent !== root;
      parent = parent.parentElement
    ) {
      ancestors.push(parent);
    }
    for (const ancestor of ancestors.reverse()) {
      const space = ancestor.getAttributeNS(xmlNamespace, "space");
      if (space) preserveSpace = space === "preserve";
      const rawBegin = ancestor.getAttribute("begin");
      if (!rawBegin) continue;
      const offset = parseTime(rawBegin);
      if (offset === null) {
        validParent = false;
        break;
      }
      parentOffset += offset;
    }
    if (!validParent) continue;

    const rawBegin = paragraph.getAttribute("begin");
    const rawEnd = paragraph.getAttribute("end");
    const rawDuration = paragraph.getAttribute("dur");
    let begin = parseTime(rawBegin);
    let end = parseTime(rawEnd);
    let duration = parseTime(rawDuration);

    // Some timedtext documents use numeric millisecond offsets, t and d.
    // These fields are not TTML ticks and must not use ttp:tickRate.
    if (root.localName === "timedtext" && rawBegin === null) {
      const t = paragraph.getAttribute("t");
      if (t !== null && /^\d+(?:\.\d+)?$/.test(t)) begin = Number(t);
    }
    if (root.localName === "timedtext" && rawDuration === null) {
      const d = paragraph.getAttribute("d");
      if (d !== null && /^\d+(?:\.\d+)?$/.test(d)) duration = Number(d);
    }
    if (begin === null || !Number.isFinite(begin)) continue;
    begin += parentOffset;
    if (end !== null) end += parentOffset;
    const until = end ?? (duration === null ? null : begin + duration);
    if (until === null || !Number.isFinite(until) || until <= begin) continue;
    const text = xmlText(paragraph, preserveSpace, rubyRole);
    if (!text.trim()) continue;
    size += text.length;
    if (size > MAX_SUBTITLE_CHARS) throw new Error("Subtitle text is too long. Select a shorter video.");
    const startMs = Math.round(begin);
    const endMs = Math.round(until);
    if (endMs > startMs) cues.push({ startMs, endMs, text });
    if (cues.length > MAX_SUBTITLE_CUES) throw new Error("Too many subtitle cues.");
  }
  if (!cues.length) {
    // Only expose timing attributes, never protected subtitle text or signed
    // delivery addresses. This identifies the next unrecognized TTML variant.
    const sample = paragraphs[0];
    const describe = (value: string | null): string =>
      value === null ? "missing" : value.slice(0, 60).replace(/[^a-zA-Z0-9:.,+-]/g, "?");
    throw new Error(
      "Netflix subtitle XML has " +
        paragraphs.length +
        " paragraphs but no usable timed cues. First paragraph timing: begin=" +
        describe(sample.getAttribute("begin") ?? sample.getAttribute("t")) +
        ", end=" +
        describe(sample.getAttribute("end")) +
        ", dur=" +
        describe(sample.getAttribute("dur") ?? sample.getAttribute("d")) +
        ", tickRate=" +
        tickRate +
        ".",
    );
  }
  return cues;
}

export function readNetflixSubtitleCues(input: string, decodeVttText: (text: string) => string): SubtitleCue[] {
  const parsed = readNetflixTimedText(input);
  return typeof parsed === "string" ? readWebVttCues(parsed, decodeVttText) : parsed;
}

export function normalizeNetflixTimedText(input: string, parseXml?: (input: string) => Document): string {
  const parsed = readNetflixTimedText(input, parseXml);
  return typeof parsed === "string" ? parsed : normalizedVttCues(parsed);
}
