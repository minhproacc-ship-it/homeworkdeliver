import {
  convertDocxHtmlToExamText,
  groupPdfTextItemsIntoStyledExamText,
  isPdfItemUnderlined,
  MAX_PDF_PAGES,
  validateExamUploadFile,
  type ExamFileType,
  type PdfTextItemLike,
  type PdfUnderlineSegment,
} from './examFileImport';

export interface ExtractedExamFile {
  text: string;
  fileType: ExamFileType;
  notes: string[];
}

type Matrix = [number, number, number, number, number, number];

function multiplyMatrix(a: Matrix, b: Matrix): Matrix {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

function transformPoint(m: Matrix, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

function extractHorizontalSegmentsFromOps(
  fnArray: number[],
  argsArray: unknown[],
  OPS: Record<string, number>,
): PdfUnderlineSegment[] {
  const segments: PdfUnderlineSegment[] = [];
  let ctm: Matrix = [1, 0, 0, 1, 0, 0];
  const stack: Matrix[] = [];
  let lastX = 0;
  let lastY = 0;

  const maybeAddSegment = (x1: number, y1: number, x2: number, y2: number) => {
    const [tx1, ty1] = transformPoint(ctm, x1, y1);
    const [tx2, ty2] = transformPoint(ctm, x2, y2);
    const width = Math.abs(tx2 - tx1);
    const height = Math.abs(ty2 - ty1);
    if (height <= 2.6 && width >= 4 && width <= 420) {
      segments.push({
        x1: Math.min(tx1, tx2),
        x2: Math.max(tx1, tx2),
        y: (ty1 + ty2) / 2,
      });
    }
  };

  for (let i = 0; i < fnArray.length; i += 1) {
    const fn = fnArray[i];
    const args = argsArray[i] as unknown[];
    if (fn === OPS.save) {
      stack.push([...ctm]);
    } else if (fn === OPS.restore) {
      ctm = stack.pop() ?? [1, 0, 0, 1, 0, 0];
    } else if (fn === OPS.transform && Array.isArray(args) && args.length >= 6) {
      ctm = multiplyMatrix(ctm, [
        Number(args[0]),
        Number(args[1]),
        Number(args[2]),
        Number(args[3]),
        Number(args[4]),
        Number(args[5]),
      ]);
    } else if (fn === OPS.rectangle && Array.isArray(args) && args.length >= 4) {
      const x = Number(args[0]);
      const y = Number(args[1]);
      const w = Number(args[2]);
      const h = Number(args[3]);
      if (Math.abs(h) <= 2.6 && Math.abs(w) >= 4) {
        maybeAddSegment(x, y + h / 2, x + w, y + h / 2);
      }
    } else if (fn === OPS.moveTo && Array.isArray(args) && args.length >= 2) {
      lastX = Number(args[0]);
      lastY = Number(args[1]);
    } else if (fn === OPS.lineTo && Array.isArray(args) && args.length >= 2) {
      const nx = Number(args[0]);
      const ny = Number(args[1]);
      maybeAddSegment(lastX, lastY, nx, ny);
      lastX = nx;
      lastY = ny;
    } else if (fn === OPS.constructPath && Array.isArray(args)) {
      // pdfjs-dist v5/v6 format: args = [paintOp, dataArray, minMax]
      const minMax = args[2] as ArrayLike<number> | undefined;
      if (minMax && minMax.length >= 4) {
        const minX = Number(minMax[0]);
        const minY = Number(minMax[1]);
        const maxX = Number(minMax[2]);
        const maxY = Number(minMax[3]);
        const [p1x, p1y] = transformPoint(ctm, minX, minY);
        const [p2x, p2y] = transformPoint(ctm, maxX, maxY);
        const w = Math.abs(p2x - p1x);
        const h = Math.abs(p2y - p1y);
        if (h <= 2.6 && w >= 4 && w <= 420) {
          segments.push({
            x1: Math.min(p1x, p2x),
            x2: Math.max(p1x, p2x),
            y: (p1y + p2y) / 2,
          });
        }
      }
      // Fallback for older constructPath format: args = [subOps, coords]
      const subOps = args[0];
      const coords = args[1];
      if (Array.isArray(subOps) && Array.isArray(coords)) {
        let ci = 0;
        let sx = 0;
        let sy = 0;
        for (const sub of subOps) {
          if (sub === OPS.moveTo) {
            sx = Number(coords[ci] ?? 0);
            sy = Number(coords[ci + 1] ?? 0);
            ci += 2;
          } else if (sub === OPS.lineTo) {
            const nx = Number(coords[ci] ?? 0);
            const ny = Number(coords[ci + 1] ?? 0);
            maybeAddSegment(sx, sy, nx, ny);
            sx = nx;
            sy = ny;
            ci += 2;
          } else if (sub === OPS.rectangle) {
            const rx = Number(coords[ci] ?? 0);
            const ry = Number(coords[ci + 1] ?? 0);
            const rw = Number(coords[ci + 2] ?? 0);
            const rh = Number(coords[ci + 3] ?? 0);
            if (Math.abs(rh) <= 2.6 && Math.abs(rw) >= 4) {
              maybeAddSegment(rx, ry + rh / 2, rx + rw, ry + rh / 2);
            }
            ci += 4;
          }
        }
      }
    }
  }

  return segments;
}

function isBoldPdfFontName(name: string): boolean {
  return /(?:bold|black|heavy|semibold|demibold|demi\b|medi(?:um)?\b|[-_,\s]b\b)/i.test(name);
}

/**
 * Extracts raw exam text from a .docx, .pdf, or .txt file entirely client-side.
 * Uses dynamic imports so mammoth and pdfjs-dist are only loaded when uploading a file.
 * Detects bold and underlined correct answers in both Word (.docx) and PDF (.pdf).
 */
export async function extractTextFromExamFile(file: File): Promise<ExtractedExamFile> {
  const validation = validateExamUploadFile(file);
  if (!validation.valid || !validation.fileType) {
    throw new Error(validation.error ?? 'Không thể đọc file đã chọn.');
  }

  const fileType = validation.fileType;
  const notes: string[] = [];

  if (fileType === 'txt') {
    const text = (await file.text()).replace(/\r\n/g, '\n').trim();
    if (!text) {
      throw new Error('File văn bản không có nội dung.');
    }
    return { text, fileType, notes };
  }

  const arrayBuffer = await file.arrayBuffer();

  if (fileType === 'docx') {
    const mammothMod = await import('mammoth');
    const mammoth = mammothMod.default ?? mammothMod;
    const htmlRes = await mammoth.convertToHtml(
      { arrayBuffer },
      { styleMap: ['u => u', 'b => strong'] },
    );
    const converted = convertDocxHtmlToExamText(htmlRes.value);
    if (converted.text) {
      if (converted.detectedStyledAnswers > 0) {
        notes.push(
          `Đã tự nhận diện ${converted.detectedStyledAnswers} phương án in đậm/gạch chân làm đáp án đúng.`,
        );
      } else {
        notes.push(
          'Chưa thấy đáp án nào được gạch chân hoặc in đậm khác biệt. Bạn có thể chọn đáp án đúng trực tiếp ở khung xem trước bên phải.',
        );
      }
      return { text: converted.text, fileType, notes };
    }
    const rawRes = await mammoth.extractRawText({ arrayBuffer });
    const rawText = rawRes.value.replace(/\r\n/g, '\n').trim();
    if (!rawText) {
      throw new Error('Không trích xuất được nội dung văn bản từ file Word này.');
    }
    return { text: rawText, fileType, notes };
  }

  // PDF extraction via pdfjs-dist with bundled Vite worker URL
  const [pdfjsLib, workerUrlMod] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrlMod.default;

  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;
  const pageCount = Math.min(pdf.numPages, MAX_PDF_PAGES);
  if (pdf.numPages > MAX_PDF_PAGES) {
    notes.push(`File PDF có ${pdf.numPages} trang; hệ thống đã đọc ${MAX_PDF_PAGES} trang đầu.`);
  }

  const pageTexts: string[] = [];
  let totalDetected = 0;

  for (let pageNum = 1; pageNum <= pageCount; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    let underlineSegments: PdfUnderlineSegment[] = [];
    try {
      const opList = await page.getOperatorList();
      underlineSegments = extractHorizontalSegmentsFromOps(
        opList.fnArray,
        opList.argsArray,
        pdfjsLib.OPS as unknown as Record<string, number>,
      );
    } catch {
      underlineSegments = [];
    }

    const stylesMap = (content.styles ?? {}) as Record<string, { fontFamily?: string }>;
    const items: PdfTextItemLike[] = content.items
      .filter((item): item is typeof item & { str: string; transform: number[]; width?: number; fontName?: string } =>
        'str' in item && 'transform' in item,
      )
      .map((item) => {
        const x = Number(item.transform[4] ?? 0);
        const y = Number(item.transform[5] ?? 0);
        const width = Number(item.width ?? item.str.length * 4.5);
        const fontId = item.fontName ?? '';
        let bold = isBoldPdfFontName(stylesMap[fontId]?.fontFamily ?? '');
        if (fontId) {
          try {
            const fontObj = page.commonObjs.get(fontId) as
              | { name?: string; bold?: boolean }
              | undefined;
            if (fontObj?.bold === true) {
              bold = true;
            } else if (fontObj?.name && isBoldPdfFontName(fontObj.name)) {
              bold = true;
            }
          } catch {
            // Font object may not be loaded into commonObjs for every PDF
          }
        }
        const underline = underlineSegments.length > 0 && isPdfItemUnderlined({ x, y, width }, underlineSegments);
        return { str: item.str, x, y, width, bold, underline };
      });

    const pageRes = groupPdfTextItemsIntoStyledExamText(items);
    if (pageRes.text) {
      pageTexts.push(pageRes.text);
      totalDetected += pageRes.detectedStyledAnswers;
    }
  }

  const joined = pageTexts.join('\n').trim();
  if (!joined) {
    throw new Error(
      'Không đọc được chữ từ file PDF này. Có thể đây là PDF dạng ảnh quét (scan) — vui lòng chuyển sang file Word (.docx) hoặc dán nội dung văn bản.',
    );
  }

  if (totalDetected > 0) {
    notes.push(`Đã tự nhận diện ${totalDetected} phương án in đậm/gạch chân làm đáp án đúng.`);
  }

  return { text: joined, fileType, notes };
}
