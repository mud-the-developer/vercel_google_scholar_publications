import { randomUUID } from 'crypto';
import {
  closeSync, constants, fstatSync, lstatSync, mkdirSync, openSync, readdirSync,
  readFileSync, renameSync, unlinkSync, writeFileSync,
} from 'fs';
import { isScholarId } from './scholar-id';
import { join } from 'path';
import type { Paper } from './types';

/**
 * data/ 디렉토리에서 미리 스크래핑된 JSON 파일을 읽어 Paper 배열을 반환한다.
 * 파일이 없으면 null을 반환한다.
 */
export function loadFallbackData(scholarId: string): Paper[] | null {
  if (!isScholarId(scholarId)) return null;

  const dir = join(process.cwd(), 'data');
  try {
    if (!lstatSync(dir, { throwIfNoEntry: false })?.isDirectory()) return null;
    const file = readdirSync(dir, { withFileTypes: true })
      .find(entry => entry.isFile() && entry.name === `${scholarId}.json`);
    if (!file) return null;

    const fd = openSync(join(dir, file.name), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const stat = fstatSync(fd);
      if (!stat.isFile() || stat.nlink !== 1) return null;
      const papers = JSON.parse(readFileSync(fd, 'utf-8'));
      return Array.isArray(papers) ? papers : null;
    } finally {
      closeSync(fd);
    }
  } catch (error) {
    if (error instanceof SyntaxError || (error instanceof Error && 'code' in error)) return null;
    throw error;
  }
}

export function saveFallbackData(scholarId: string, papers: Paper[]): string {
  if (!isScholarId(scholarId)) throw new Error('Invalid scholar_id');

  const dir = join(process.cwd(), 'data');
  const directory = lstatSync(dir, { throwIfNoEntry: false });
  if (!directory) mkdirSync(dir);
  else if (!directory.isDirectory()) throw new Error('Invalid data directory');

  const destination = join(dir, `${scholarId}.json`);
  const existing = lstatSync(destination, { throwIfNoEntry: false });
  if (existing && (!existing.isFile() || existing.nlink !== 1)) throw new Error('Invalid data file');

  // Publish a complete file without ever opening the destination for writing.
  const temporary = join(dir, `${randomUUID()}.tmp`);
  const fd = openSync(temporary, 'wx');
  try {
    try {
      writeFileSync(fd, JSON.stringify(papers, null, 2));
    } finally {
      closeSync(fd);
    }
    renameSync(temporary, destination);
  } catch (error) {
    unlinkSync(temporary);
    throw error;
  }
  return destination;
}
