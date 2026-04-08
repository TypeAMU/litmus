/**
 * ADB logcat parser and noise filter.
 *
 * Parses standard logcat formats (threadtime, brief, time) into structured
 * entries, filters known-noisy tags, and detects crashes/ANRs.
 */

// ── Types ──────────────────────────────────────────────────────────────────

export interface LogcatEntry {
  timestamp: string;
  pid: string;
  tid: string;
  level: LogLevel;
  tag: string;
  message: string;
  raw: string;
  lineNumber: number;
}

export type LogLevel = "V" | "D" | "I" | "W" | "E" | "F" | "S";

export interface LogcatParseResult {
  entries: LogcatEntry[];
  unparsed: string[];
  totalLines: number;
}

export interface LogcatFilterResult {
  /** Entries after noise removal */
  filtered: LogcatEntry[];
  /** Count of entries removed per noise tag */
  noiseRemoved: Record<string, number>;
  /** Detected crash/ANR blocks */
  crashes: CrashBlock[];
  /** Summary stats */
  stats: LogcatStats;
}

export interface CrashBlock {
  type: "crash" | "anr";
  pid: string;
  tag: string;
  lines: LogcatEntry[];
  summary: string;
}

export interface LogcatStats {
  total: number;
  byLevel: Record<LogLevel, number>;
  topTags: { tag: string; count: number }[];
  noiseFiltered: number;
  crashCount: number;
  anrCount: number;
  timeRange: { start: string; end: string } | null;
}

// ── Noise filter: tags that produce high-volume, low-signal output ─────────

const NOISE_TAGS = new Set([
  // Graphics/rendering
  "Choreographer",
  "OpenGLRenderer",
  "hwui",
  "RenderThread",
  "BufferQueueProducer",
  "GraphicBufferSource",
  "SurfaceFlinger",
  "gralloc",
  "EGL_emulation",
  "libEGL",
  "SurfaceControl",

  // GC / memory (routine)
  "art",
  "dalvikvm",
  "HeapTaskDaemon",

  // Input system
  "InputDispatcher",
  "InputReader",
  "InputMethodManager",
  "ViewRootImpl",
  "InputTransport",

  // System chatter
  "ActivityThread",
  "ActivityManager",
  "Looper",
  "MessageQueue",
  "System.err",
  "NetworkMonitor",
  "ConnectivityManager",
  "WifiManager",
  "TelephonyRegistry",

  // Audio
  "AudioTrack",
  "AudioFlinger",
  "AudioPolicyManager",

  // Power
  "PowerManagerService",
  "BatteryStats",

  // Misc SDK noise
  "chatty",
  "Zygote",
  "SELinux",
  "StrictMode",
]);

/**
 * Tags that should NOT be filtered even if they would normally be noise,
 * when they appear with Error/Fatal level.
 */
const NOISE_EXCEPT_ON_ERROR = new Set([
  "ActivityManager",
  "art",
  "dalvikvm",
  "System.err",
]);

// ── Parsers ────────────────────────────────────────────────────────────────

/**
 * threadtime format (default `adb logcat -v threadtime`):
 * MM-DD HH:MM:SS.mmm  PID  TID LEVEL TAG: message
 */
const THREADTIME_RE =
  /^(\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d{3})\s+(\d+)\s+(\d+)\s+([VDIWEFS])\s+(.+?)\s*:\s(.*)$/;

/**
 * brief format (`adb logcat -v brief`):
 * LEVEL/TAG(PID): message
 */
const BRIEF_RE = /^([VDIWEFS])\/(.+?)\(\s*(\d+)\):\s(.*)$/;

/**
 * time format (`adb logcat -v time`):
 * MM-DD HH:MM:SS.mmm LEVEL/TAG(PID): message
 */
const TIME_RE =
  /^(\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d{3})\s+([VDIWEFS])\/(.+?)\(\s*(\d+)\):\s(.*)$/;

function parseThreadtime(line: string, lineNumber: number): LogcatEntry | null {
  const m = line.match(THREADTIME_RE);
  if (!m) return null;
  return {
    timestamp: m[1],
    pid: m[2],
    tid: m[3],
    level: m[4] as LogLevel,
    tag: m[5].trim(),
    message: m[6],
    raw: line,
    lineNumber,
  };
}

function parseBrief(line: string, lineNumber: number): LogcatEntry | null {
  const m = line.match(BRIEF_RE);
  if (!m) return null;
  return {
    timestamp: "",
    pid: m[3],
    tid: "",
    level: m[1] as LogLevel,
    tag: m[2].trim(),
    message: m[4],
    raw: line,
    lineNumber,
  };
}

function parseTime(line: string, lineNumber: number): LogcatEntry | null {
  const m = line.match(TIME_RE);
  if (!m) return null;
  return {
    timestamp: m[1],
    pid: m[4],
    tid: "",
    level: m[2] as LogLevel,
    tag: m[3].trim(),
    message: m[5],
    raw: line,
    lineNumber,
  };
}

// ── Public API ─────────────────────────────────────────────────────────────

/** Detect whether the input looks like ADB logcat output. */
export function isLogcat(text: string): boolean {
  const lines = text.split("\n").slice(0, 30);
  let matches = 0;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (THREADTIME_RE.test(trimmed) || BRIEF_RE.test(trimmed) || TIME_RE.test(trimmed)) {
      matches++;
    }
  }
  // If at least 40% of non-empty first 30 lines match logcat format
  const nonEmpty = lines.filter((l) => l.trim()).length;
  return nonEmpty > 0 && matches / nonEmpty >= 0.4;
}

/** Parse raw logcat text into structured entries. */
export function parseLogcat(text: string): LogcatParseResult {
  const lines = text.split("\n");
  const entries: LogcatEntry[] = [];
  const unparsed: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Skip logcat header lines
    if (line.startsWith("--------- beginning of")) continue;

    const entry =
      parseThreadtime(line, i + 1) ??
      parseTime(line, i + 1) ??
      parseBrief(line, i + 1);

    if (entry) {
      entries.push(entry);
    } else {
      // Could be a continuation line (stack trace, etc.) — attach to previous entry
      if (entries.length > 0) {
        const prev = entries[entries.length - 1];
        prev.message += "\n" + lines[i];
        prev.raw += "\n" + lines[i];
      } else {
        unparsed.push(line);
      }
    }
  }

  return { entries, unparsed, totalLines: lines.length };
}

/** Filter noise tags and detect crashes. */
export function filterLogcat(entries: LogcatEntry[]): LogcatFilterResult {
  const filtered: LogcatEntry[] = [];
  const noiseRemoved: Record<string, number> = {};
  const crashes: CrashBlock[] = [];

  let currentCrash: CrashBlock | null = null;

  for (const entry of entries) {
    // Detect crash/ANR start
    if (isCrashStart(entry)) {
      if (currentCrash) crashes.push(currentCrash);
      currentCrash = {
        type: entry.tag === "ANR" || entry.message.includes("ANR") ? "anr" : "crash",
        pid: entry.pid,
        tag: entry.tag,
        lines: [entry],
        summary: entry.message.split("\n")[0],
      };
      filtered.push(entry);
      continue;
    }

    // Continue collecting crash block (stack traces share PID)
    if (currentCrash && entry.pid === currentCrash.pid && isStackTraceLine(entry)) {
      currentCrash.lines.push(entry);
      filtered.push(entry);
      continue;
    }

    // End crash block if PID changes or non-stack-trace line
    if (currentCrash && (entry.pid !== currentCrash.pid || !isStackTraceLine(entry))) {
      crashes.push(currentCrash);
      currentCrash = null;
    }

    // Noise filter
    if (isNoise(entry)) {
      noiseRemoved[entry.tag] = (noiseRemoved[entry.tag] || 0) + 1;
      continue;
    }

    filtered.push(entry);
  }

  // Flush last crash block
  if (currentCrash) crashes.push(currentCrash);

  return {
    filtered,
    noiseRemoved,
    crashes,
    stats: computeStats(entries, filtered, noiseRemoved, crashes),
  };
}

/** Full pipeline: detect, parse, filter, and format for AI analysis. */
export function preprocessLogcat(rawText: string): {
  isLogcatFormat: boolean;
  preprocessed: string;
  stats: LogcatStats | null;
  crashes: CrashBlock[];
} {
  if (!isLogcat(rawText)) {
    return { isLogcatFormat: false, preprocessed: rawText, stats: null, crashes: [] };
  }

  const { entries } = parseLogcat(rawText);
  const { filtered, crashes, stats } = filterLogcat(entries);

  // Build preprocessed output for AI
  const sections: string[] = [];

  // Stats header
  sections.push("=== LOGCAT ANALYSIS PREPROCESSING ===");
  sections.push(`Total entries: ${stats.total} | After noise filter: ${filtered.length} | Removed: ${stats.noiseFiltered}`);
  sections.push(`Levels: E=${stats.byLevel.E || 0} F=${stats.byLevel.F || 0} W=${stats.byLevel.W || 0} I=${stats.byLevel.I || 0} D=${stats.byLevel.D || 0}`);
  if (stats.timeRange) {
    sections.push(`Time range: ${stats.timeRange.start} to ${stats.timeRange.end}`);
  }
  sections.push("");

  // Crashes/ANRs first (highest priority)
  if (crashes.length > 0) {
    sections.push(`=== ${crashes.filter((c) => c.type === "crash").length} CRASH(ES), ${crashes.filter((c) => c.type === "anr").length} ANR(S) DETECTED ===`);
    for (const crash of crashes) {
      sections.push(`\n--- ${crash.type.toUpperCase()}: ${crash.summary} (PID ${crash.pid}) ---`);
      for (const line of crash.lines) {
        sections.push(line.raw);
      }
    }
    sections.push("");
  }

  // Top error/warning tags
  const errorEntries = filtered.filter((e) => e.level === "E" || e.level === "F");
  if (errorEntries.length > 0) {
    sections.push("=== ERRORS & FATALS ===");
    for (const entry of errorEntries) {
      sections.push(entry.raw);
    }
    sections.push("");
  }

  const warnEntries = filtered.filter((e) => e.level === "W");
  if (warnEntries.length > 0) {
    sections.push("=== WARNINGS ===");
    for (const entry of warnEntries) {
      sections.push(entry.raw);
    }
    sections.push("");
  }

  // Remaining (info/debug) — truncate if too long
  const infoEntries = filtered.filter((e) => e.level !== "E" && e.level !== "F" && e.level !== "W");
  if (infoEntries.length > 0) {
    sections.push("=== INFO/DEBUG (context) ===");
    const maxInfo = 200;
    for (const entry of infoEntries.slice(0, maxInfo)) {
      sections.push(entry.raw);
    }
    if (infoEntries.length > maxInfo) {
      sections.push(`... (${infoEntries.length - maxInfo} more info/debug entries omitted)`);
    }
  }

  return {
    isLogcatFormat: true,
    preprocessed: sections.join("\n"),
    stats,
    crashes,
  };
}

// ── Helpers ────────────────────────────────────────────────────────────────

function isNoise(entry: LogcatEntry): boolean {
  if (!NOISE_TAGS.has(entry.tag)) return false;
  // Keep errors/fatals from tags that are noisy at info/debug but meaningful at error
  if (NOISE_EXCEPT_ON_ERROR.has(entry.tag) && (entry.level === "E" || entry.level === "F")) {
    return false;
  }
  // Always keep if the message mentions crash, exception, or fatal
  const lower = entry.message.toLowerCase();
  if (lower.includes("fatal") || lower.includes("exception") || lower.includes("crash")) {
    return false;
  }
  return true;
}

function isCrashStart(entry: LogcatEntry): boolean {
  if (entry.level === "F") return true;
  if (entry.tag === "AndroidRuntime" && entry.message.includes("FATAL EXCEPTION")) return true;
  if (entry.tag === "ANR" || (entry.tag === "ActivityManager" && entry.message.includes("ANR"))) return true;
  if (entry.message.includes("Build.FINGERPRINT")) return true;
  return false;
}

function isStackTraceLine(entry: LogcatEntry): boolean {
  const msg = entry.message.trim();
  return (
    msg.startsWith("at ") ||
    msg.startsWith("Caused by:") ||
    msg.startsWith("...") ||
    msg.includes("\tat ") ||
    entry.tag === "AndroidRuntime" ||
    entry.tag === "System.err"
  );
}

function computeStats(
  all: LogcatEntry[],
  filtered: LogcatEntry[],
  noiseRemoved: Record<string, number>,
  crashes: CrashBlock[]
): LogcatStats {
  const byLevel: Record<LogLevel, number> = { V: 0, D: 0, I: 0, W: 0, E: 0, F: 0, S: 0 };
  for (const e of all) {
    byLevel[e.level] = (byLevel[e.level] || 0) + 1;
  }

  // Top tags by frequency (from filtered, not all)
  const tagCounts: Record<string, number> = {};
  for (const e of filtered) {
    tagCounts[e.tag] = (tagCounts[e.tag] || 0) + 1;
  }
  const topTags = Object.entries(tagCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([tag, count]) => ({ tag, count }));

  const timestamps = all.filter((e) => e.timestamp).map((e) => e.timestamp);
  const timeRange =
    timestamps.length >= 2
      ? { start: timestamps[0], end: timestamps[timestamps.length - 1] }
      : null;

  const totalNoise = Object.values(noiseRemoved).reduce((sum, n) => sum + n, 0);

  return {
    total: all.length,
    byLevel,
    topTags,
    noiseFiltered: totalNoise,
    crashCount: crashes.filter((c) => c.type === "crash").length,
    anrCount: crashes.filter((c) => c.type === "anr").length,
    timeRange,
  };
}
