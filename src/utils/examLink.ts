import type { StudentInfoField } from '../types';
import { ID_PATTERN, sanitizeText } from './validation';

export const MAX_STUDENT_INFO_FIELDS = 10;
export const MAX_STUDENT_INFO_VALUE_LEN = 160;
export const MAX_STUDENT_INFO_LABEL_LEN = 60;

export const PRESET_STUDENT_INFO_FIELDS: StudentInfoField[] = [
  { id: 'fullName', label: 'Họ và tên', required: true },
  { id: 'className', label: 'Lớp', required: true },
  { id: 'studentCode', label: 'Số báo danh / Mã HS', required: false },
  { id: 'school', label: 'Trường', required: false },
  { id: 'phone', label: 'Số điện thoại', required: false },
];

export const DEFAULT_REQUIRED_STUDENT_FIELDS: StudentInfoField[] = [
  { id: 'fullName', label: 'Họ và tên', required: true },
];

/**
 * Normalizes teacher-configured participant info fields for safe display & persistence.
 */
export function normalizeStudentInfoFields(fields?: StudentInfoField[]): StudentInfoField[] {
  if (!Array.isArray(fields) || fields.length === 0) {
    return DEFAULT_REQUIRED_STUDENT_FIELDS.map((f) => ({ ...f }));
  }
  const seen = new Set<string>();
  const out: StudentInfoField[] = [];
  for (const raw of fields) {
    if (out.length >= MAX_STUDENT_INFO_FIELDS) break;
    const id = sanitizeText(String(raw.id ?? ''), 40).replace(/[^a-zA-Z0-9_-]/g, '_');
    const label = sanitizeText(String(raw.label ?? ''), MAX_STUDENT_INFO_LABEL_LEN);
    if (!id || !label || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, label, required: Boolean(raw.required) });
  }
  return out.length > 0 ? out : DEFAULT_REQUIRED_STUDENT_FIELDS.map((f) => ({ ...f }));
}

/**
 * Generates a unique safe ID for a teacher-added custom info field.
 */
export function buildCustomFieldId(label: string, existingIds: string[]): string {
  const base = label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24) || 'field';
  let candidate = base;
  let suffix = 2;
  const set = new Set(existingIds);
  while (set.has(candidate)) {
    candidate = `${base}_${suffix}`;
    suffix += 1;
  }
  return candidate;
}

/**
 * Builds the shareable link URL for an exam ID.
 */
export function buildExamShareUrl(examId: string, origin?: string): string {
  const base = origin ?? (typeof window !== 'undefined' ? window.location.origin : '');
  return `${base}/?exam=${encodeURIComponent(examId)}`;
}

/**
 * Safely parses an exam ID from a URL query string (?exam=...).
 */
export function extractExamIdFromSearch(search: string): string | null {
  try {
    const params = new URLSearchParams(search);
    const raw = (params.get('exam') ?? '').trim();
    if (!raw || raw.length > 128 || !ID_PATTERN.test(raw)) return null;
    return raw;
  } catch {
    return null;
  }
}

export interface StudentEntryValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  displayName: string;
  studentCode: string;
  cleanedValues: Record<string, string>;
}

/**
 * Validates and sanitizes unauthenticated guest student inputs before entering an exam.
 */
export function validateStudentInfoEntry(
  fields: StudentInfoField[],
  values: Record<string, string>,
): StudentEntryValidationResult {
  const normalizedFields = normalizeStudentInfoFields(fields);
  const errors: Record<string, string> = {};
  const cleanedValues: Record<string, string> = {};

  for (const field of normalizedFields) {
    const cleaned = sanitizeText(values[field.id] ?? '', MAX_STUDENT_INFO_VALUE_LEN);
    if (field.required && !cleaned) {
      errors[field.id] = `Vui lòng nhập ${field.label}.`;
    }
    if (cleaned) {
      cleanedValues[field.id] = cleaned;
    }
  }

  const displayName =
    cleanedValues.fullName ||
    Object.values(cleanedValues)[0] ||
    'Học sinh';
  const studentCode = (cleanedValues.studentCode ?? '').slice(0, 40);

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    displayName: displayName.slice(0, 100),
    studentCode,
    cleanedValues,
  };
}
