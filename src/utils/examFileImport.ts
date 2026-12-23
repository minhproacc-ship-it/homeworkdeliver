export type ExamFileType = 'docx' | 'pdf' | 'txt';

export const MAX_EXAM_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_PDF_PAGES = 40;

export interface ExamFileValidationResult {
  valid: boolean;
  fileType?: ExamFileType;
  error?: string;
}

export interface PdfTextItemLike {
  str: string;
  x: number;
  y: number;
  width?: number;
  bold?: boolean;
  underline?: boolean;
}

export interface StyledChar {
  ch: string;
  bold: boolean;
  underline: boolean;
}

export interface PdfUnderlineSegment {
  x1: number;
  x2: number;
  y: number;
}

interface ParsedOptionCandidate {
  lineIndex: number;
  segStart: number;
  segEnd: number;
  letter: string;
  punct: string;
  bodyText: string;
  alreadyStarred: boolean;
  labelUnderline: boolean;
  labelBold: boolean;
  bodyUnderline: boolean;
  bodyUnderlineRatio: number;
  bodyBold: boolean;
  bodyBoldRatio: number;
}

interface LineEntry {
  text: string;
  chars: StyledChar[];
  options: ParsedOptionCandidate[];
}

const QUESTION_START_RE = /^(?:C[âa]u|B[àa]i|Question)\s*\d+\s*(?:(?:\[[^\]]{1,20}\]|\([^)]{1,20}\))\s*)?[:.)\-]/i;
const ANSWER_OR_EXP_RE = /^(?:Đáp án|Key|Answer|Lời giải|Giải thích|HD|Hướng dẫn|Gợi ý|Đáp án mẫu)\s*[:.]/i;
const SINGLE_OPT_RE = /^(\*)?\s*([A-F])\s*([.):])\s*(.*)$/i;
const INLINE_OPT_SPLIT_RE = /(?:^|\s{2,}|\t)(\*)?([A-F])\s*([.):])\s*/gi;

/**
 * Validates an uploaded exam file by extension and size.
 */
export function validateExamUploadFile(file: {
  name: string;
  size: number;
}): ExamFileValidationResult {
  const lower = file.name.trim().toLowerCase();
  if (lower.endsWith('.doc')) {
    return {
      valid: false,
      error: 'Định dạng .doc cũ chưa được hỗ trợ trực tiếp. Vui lòng lưu lại thành .docx hoặc .pdf trong Word rồi tải lên.',
    };
  }

  let fileType: ExamFileType | undefined;
  if (lower.endsWith('.docx')) fileType = 'docx';
  else if (lower.endsWith('.pdf')) fileType = 'pdf';
  else if (lower.endsWith('.txt')) fileType = 'txt';

  if (!fileType) {
    return {
      valid: false,
      error: 'Chỉ hỗ trợ file Word (.docx), PDF (.pdf) hoặc văn bản (.txt).',
    };
  }

  if (file.size === 0) {
    return { valid: false, error: 'File rỗng, không có nội dung để đọc.' };
  }

  if (file.size > MAX_EXAM_FILE_BYTES) {
    return { valid: false, error: 'Kích thước file vượt quá giới hạn 10 MB.' };
  }

  return { valid: true, fileType };
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, num: string) => {
      const code = Number(num);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    });
}

function parseInlineStyledHtmlLine(rawLine: string): StyledChar[] {
  const chars: StyledChar[] = [];
  const styleStack: Array<{ tag: string; bold: boolean; underline: boolean }> = [];
  let boldDepth = 0;
  let underlineDepth = 0;
  const tagRe = /<\/?([a-zA-Z0-9]+)(?:\s[^>]*)?>/g;

  const pushText = (chunk: string) => {
    const decoded = decodeHtmlEntities(chunk);
    for (const ch of decoded) {
      chars.push({
        ch: ch === '\r' ? '' : ch,
        bold: boldDepth > 0,
        underline: underlineDepth > 0,
      });
    }
  };

  let lastIdx = 0;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(rawLine)) !== null) {
    if (m.index > lastIdx) {
      pushText(rawLine.slice(lastIdx, m.index));
    }
    const full = m[0];
    const tag = m[1].toLowerCase();
    const isClose = full.startsWith('</');
    const isSelfClosing = /\/>$/.test(full) || tag === 'br' || tag === 'hr' || tag === 'img';

    if (isClose) {
      for (let i = styleStack.length - 1; i >= 0; i -= 1) {
        if (styleStack[i].tag === tag) {
          const popped = styleStack.splice(i, 1)[0];
          if (popped.bold) boldDepth = Math.max(0, boldDepth - 1);
          if (popped.underline) underlineDepth = Math.max(0, underlineDepth - 1);
          break;
        }
      }
    } else if (!isSelfClosing) {
      const addsBold =
        tag === 'strong' ||
        tag === 'b' ||
        /style\s*=\s*["'][^"']*font-weight\s*:\s*(?:bold|[6-9]00)/i.test(full);
      const addsUnderline =
        tag === 'u' ||
        /style\s*=\s*["'][^"']*text-decoration[^"']*underline/i.test(full);
      styleStack.push({ tag, bold: addsBold, underline: addsUnderline });
      if (addsBold) boldDepth += 1;
      if (addsUnderline) underlineDepth += 1;
    }

    lastIdx = m.index + full.length;
  }

  if (lastIdx < rawLine.length) {
    pushText(rawLine.slice(lastIdx));
  }

  return trimAndCollapseStyledChars(chars);
}

function trimAndCollapseStyledChars(input: StyledChar[]): StyledChar[] {
  const out: StyledChar[] = [];
  let prevSpace = false;
  for (const item of input) {
    if (!item.ch) continue;
    if (item.ch === '\t') {
      // Preserve wide tab break as double space for inline option splitting
      out.push({ ch: ' ', bold: false, underline: false });
      out.push({ ch: ' ', bold: false, underline: false });
      prevSpace = true;
      continue;
    }
    if (item.ch === ' ') {
      if (out.length === 0) continue;
      if (prevSpace) {
        // Allow up to two consecutive spaces to preserve inline multi-column option gaps
        const last = out[out.length - 1];
        const secondLast = out[out.length - 2];
        if (last?.ch === ' ' && secondLast?.ch === ' ') continue;
      }
      out.push({ ch: ' ', bold: item.bold, underline: item.underline });
      prevSpace = true;
    } else {
      out.push(item);
      prevSpace = false;
    }
  }
  while (out.length > 0 && out[out.length - 1].ch === ' ') {
    out.pop();
  }
  return out;
}

function computeStyleStats(
  chars: StyledChar[],
  start: number,
  end: number,
): { anyUnderline: boolean; underlineRatio: number; anyBold: boolean; boldRatio: number } {
  let total = 0;
  let boldCount = 0;
  let underlineCount = 0;
  for (let i = start; i < end && i < chars.length; i += 1) {
    const c = chars[i];
    if (!c || c.ch === ' ' || c.ch === '\t') continue;
    total += 1;
    if (c.bold) boldCount += 1;
    if (c.underline) underlineCount += 1;
  }
  if (total === 0) {
    return { anyUnderline: false, underlineRatio: 0, anyBold: false, boldRatio: 0 };
  }
  return {
    anyUnderline: underlineCount > 0,
    underlineRatio: underlineCount / total,
    anyBold: boldCount > 0,
    boldRatio: boldCount / total,
  };
}

function extractOptionCandidatesFromLine(
  lineIndex: number,
  chars: StyledChar[],
): ParsedOptionCandidate[] {
  const text = chars.map((c) => c.ch).join('');
  if (!text || QUESTION_START_RE.test(text) || ANSWER_OR_EXP_RE.test(text)) {
    return [];
  }

  // Try inline multi-option detection first (e.g., "A. 1   B. 2   C. 3   D. 4")
  const inlineMatches: Array<{ start: number; headerEnd: number; star: boolean; letter: string; punct: string }> = [];
  INLINE_OPT_SPLIT_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = INLINE_OPT_SPLIT_RE.exec(text)) !== null) {
    const full = m[0];
    const leadWsLen = full.length - full.trimStart().length;
    inlineMatches.push({
      start: m.index + leadWsLen,
      headerEnd: m.index + full.length,
      star: Boolean(m[1]),
      letter: m[2].toUpperCase(),
      punct: m[3],
    });
  }

  const buildCandidate = (
    segStart: number,
    segEnd: number,
    headerEnd: number,
    star: boolean,
    letter: string,
    punct: string,
  ): ParsedOptionCandidate => {
    // Locate exact letter character inside [segStart, headerEnd)
    let letterIdx = segStart;
    for (let i = segStart; i < headerEnd; i += 1) {
      if (chars[i]?.ch.toUpperCase() === letter) {
        letterIdx = i;
        break;
      }
    }
    const labelChar = chars[letterIdx];
    const bodyStats = computeStyleStats(chars, headerEnd, segEnd);
    return {
      lineIndex,
      segStart,
      segEnd,
      letter,
      punct,
      bodyText: text.slice(headerEnd, segEnd).trim(),
      alreadyStarred: star,
      labelUnderline: Boolean(labelChar?.underline),
      labelBold: Boolean(labelChar?.bold),
      bodyUnderline: bodyStats.anyUnderline,
      bodyUnderlineRatio: bodyStats.underlineRatio,
      bodyBold: bodyStats.anyBold,
      bodyBoldRatio: bodyStats.boldRatio,
    };
  };

  if (inlineMatches.length >= 2) {
    return inlineMatches.map((im, idx) => {
      const segEnd = idx + 1 < inlineMatches.length ? inlineMatches[idx + 1].start : text.length;
      return buildCandidate(im.start, segEnd, im.headerEnd, im.star, im.letter, im.punct);
    });
  }

  // Fallback: single option at start of line
  const single = text.match(SINGLE_OPT_RE);
  if (!single) return [];
  const headerLen = text.length - single[4].length;
  return [buildCandidate(0, text.length, headerLen, Boolean(single[1]), single[2].toUpperCase(), single[3])];
}

/**
 * Picks the correct styled option index(es) within one question using differential priority:
 * 1. Underlined label (if strictly fewer than all options are underlined)
 * 2. Underlined body text (if strictly fewer than all options are underlined)
 * 3. Bolded body text (>= 50%, then any bold body text — ignores uniform bold labels!)
 * 4. Bolded label (only if strictly fewer than all options are bolded)
 * Returns an empty array if styling is uniform across all options or manual "*" already exists.
 */
function pickStyledAnswerCandidates(options: ParsedOptionCandidate[]): ParsedOptionCandidate[] {
  const total = options.length;
  if (total < 2) return [];
  if (options.some((o) => o.alreadyStarred)) return [];

  const selectDifferential = (predicate: (o: ParsedOptionCandidate) => boolean) => {
    const matches = options.filter(predicate);
    if (matches.length > 0 && matches.length < total) return matches;
    return null;
  };

  // Priority 1: Underline (most unambiguous signal in Vietnamese Word/PDF exams)
  const labelUnderlined = selectDifferential((o) => o.labelUnderline);
  if (labelUnderlined) return [labelUnderlined[0]];

  const bodyFullUnderlined = selectDifferential((o) => o.bodyUnderlineRatio >= 0.5);
  if (bodyFullUnderlined) return [bodyFullUnderlined[0]];

  const bodyAnyUnderlined = selectDifferential((o) => o.bodyUnderline);
  if (bodyAnyUnderlined) return [bodyAnyUnderlined[0]];

  // Priority 2: Bold body text (beats uniform bold A. B. C. D. labels!)
  const bodyFullBold = selectDifferential((o) => o.bodyBoldRatio >= 0.5);
  if (bodyFullBold) return [bodyFullBold[0]];

  const bodyAnyBold = selectDifferential((o) => o.bodyBold);
  if (bodyAnyBold) return [bodyAnyBold[0]];

  // Priority 3: Bold option label (only when NOT all options have bold labels)
  const labelBold = selectDifferential((o) => o.labelBold);
  if (labelBold) return [labelBold[0]];

  return [];
}

function finalizeStyledLines(lines: LineEntry[]): {
  text: string;
  detectedStyledAnswers: number;
} {
  let detectedStyledAnswers = 0;
  const starredStartsByLine = new Map<number, Set<number>>();

  const markQuestionOptions = (questionOptions: ParsedOptionCandidate[]) => {
    const winners = pickStyledAnswerCandidates(questionOptions);
    for (const w of winners) {
      let set = starredStartsByLine.get(w.lineIndex);
      if (!set) {
        set = new Set<number>();
        starredStartsByLine.set(w.lineIndex, set);
      }
      set.add(w.segStart);
      detectedStyledAnswers += 1;
    }
  };

  let currentQuestionOpts: ParsedOptionCandidate[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const entry = lines[i];
    const t = entry.text;
    if (QUESTION_START_RE.test(t)) {
      markQuestionOptions(currentQuestionOpts);
      currentQuestionOpts = [];
      continue;
    }
    if (entry.options.length > 0) {
      // If we suddenly see option "A." after already collecting options, treat as a new question block
      if (entry.options[0].letter === 'A' && currentQuestionOpts.length >= 2) {
        markQuestionOptions(currentQuestionOpts);
        currentQuestionOpts = [];
      }
      currentQuestionOpts.push(...entry.options);
    } else if (ANSWER_OR_EXP_RE.test(t)) {
      markQuestionOptions(currentQuestionOpts);
      currentQuestionOpts = [];
    }
  }
  markQuestionOptions(currentQuestionOpts);

  const rendered = lines.map((entry, idx) => {
    const stars = starredStartsByLine.get(idx);
    if (!stars || stars.size === 0) {
      return entry.text.replace(/[ \t]{3,}/g, '  ').trim();
    }
    let out = '';
    for (let pos = 0; pos < entry.text.length; pos += 1) {
      if (stars.has(pos)) {
        out += '*';
      }
      out += entry.text[pos];
    }
    return out
      .replace(/\*\s*\*([A-F]\s*[.):])/gi, '*$1')
      .replace(/[ \t]{3,}/g, '  ')
      .trim();
  });

  // Collapse consecutive blank lines to at most one blank line
  const compacted: string[] = [];
  let lastBlank = false;
  for (const line of rendered) {
    if (!line) {
      if (!lastBlank && compacted.length > 0) compacted.push('');
      lastBlank = true;
    } else {
      compacted.push(line);
      lastBlank = false;
    }
  }

  return {
    text: compacted.join('\n').trim(),
    detectedStyledAnswers,
  };
}

/**
 * Converts HTML extracted from a .docx exam file into Azota-style raw text.
 * Uses per-character bold/underline tracking and differential per-question matching so that:
 * - Uniformly bolded labels (A. B. C. D.) do NOT cause false positives.
 * - Underlined correct answers beat bold labels.
 * - Bolded answer body text beats bold labels.
 */
export function convertDocxHtmlToExamText(html: string): {
  text: string;
  detectedStyledAnswers: number;
} {
  const blockNormalized = html
    .replace(/\r\n/g, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<\/(?:td|th)>/gi, '  ');

  const rawLines = blockNormalized.split('\n');
  const entries: LineEntry[] = rawLines.map((raw) => {
    const chars = parseInlineStyledHtmlLine(raw);
    const text = chars.map((c) => c.ch).join('');
    return {
      text,
      chars,
      options: extractOptionCandidatesFromLine(0, chars),
    };
  });

  // Fix lineIndex on extracted option candidates
  for (let i = 0; i < entries.length; i += 1) {
    for (const opt of entries[i].options) {
      opt.lineIndex = i;
    }
  }

  return finalizeStyledLines(entries);
}

/**
 * Checks whether a PDF text box overlaps horizontally with an underline stroke directly below its baseline.
 */
export function isPdfItemUnderlined(
  item: { x: number; y: number; width: number },
  segments: PdfUnderlineSegment[],
): boolean {
  const w = Math.max(2, item.width);
  const itemEnd = item.x + w;
  for (const seg of segments) {
    if (seg.y < item.y - 5.5 || seg.y > item.y + 1.2) continue;
    const overlap = Math.min(itemEnd, seg.x2) - Math.max(item.x, seg.x1);
    if (overlap >= Math.min(3.5, w * 0.35)) {
      return true;
    }
  }
  return false;
}

/**
 * Reconstructs ordered exam text from PDF.js text items AND resolves styled (bold/underlined)
 * correct answers using the same differential per-question logic as Word files.
 */
export function groupPdfTextItemsIntoStyledExamText(
  items: PdfTextItemLike[],
  yTolerance = 3.5,
): { text: string; detectedStyledAnswers: number } {
  const clean = items
    .map((it) => ({
      str: it.str,
      x: it.x,
      y: it.y,
      width: it.width,
      bold: Boolean(it.bold),
      underline: Boolean(it.underline),
    }))
    .filter((it) => it.str && it.str.trim().length > 0);

  if (clean.length === 0) return { text: '', detectedStyledAnswers: 0 };

  clean.sort((a, b) => {
    if (Math.abs(a.y - b.y) > yTolerance) return b.y - a.y;
    return a.x - b.x;
  });

  const rows: typeof clean[] = [];
  for (const item of clean) {
    const lastRow = rows[rows.length - 1];
    if (!lastRow || Math.abs(lastRow[0].y - item.y) > yTolerance) {
      rows.push([item]);
    } else {
      lastRow.push(item);
    }
  }

  const entries: LineEntry[] = [];
  for (let rowIdx = 0; rowIdx < rows.length; rowIdx += 1) {
    const row = rows[rowIdx];
    row.sort((a, b) => a.x - b.x);
    const chars: StyledChar[] = [];
    let prevEndX: number | null = null;
    for (const item of row) {
      const piece = item.str.trim();
      if (!piece) continue;
      if (chars.length > 0) {
        const gap = prevEndX !== null ? item.x - prevEndX : 0;
        if (gap > 22) {
          chars.push({ ch: ' ', bold: false, underline: false });
          chars.push({ ch: ' ', bold: false, underline: false });
        } else if (gap > 1.2 || !/^[.,):;!?]/.test(piece)) {
          chars.push({ ch: ' ', bold: false, underline: false });
        }
      }
      for (const ch of piece) {
        chars.push({ ch, bold: item.bold, underline: item.underline });
      }
      const estimatedWidth =
        typeof item.width === 'number' && item.width > 0 ? item.width : piece.length * 4.5;
      prevEndX = item.x + estimatedWidth;
    }
    const trimmed = trimAndCollapseStyledChars(chars);
    const text = trimmed.map((c) => c.ch).join('');
    if (!text) continue;
    const opts = extractOptionCandidatesFromLine(entries.length, trimmed);
    entries.push({ text, chars: trimmed, options: opts });
  }

  return finalizeStyledLines(entries);
}

/**
 * Convenience plain-text wrapper for PDF line reconstruction.
 */
export function groupPdfTextItemsIntoLines(
  items: PdfTextItemLike[],
  yTolerance = 3.5,
): string {
  return groupPdfTextItemsIntoStyledExamText(items, yTolerance).text;
}
