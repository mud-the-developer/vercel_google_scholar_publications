import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadFallbackData, saveFallbackData } from '../lib/fallback';

const id = '-Example_123';
const papers = [{ title: 'Sample', authors: 'A', citationCount: 1, year: 2025, scholarUrl: '' }];

describe('local Scholar fallback', () => {
  let root: string;
  let dir: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'scholar-fallback-'));
    dir = join(root, 'data');
    vi.spyOn(process, 'cwd').mockReturnValue(root);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(root, { recursive: true, force: true });
  });

  it('loads only the matching profile and supports refreshing it', () => {
    expect(loadFallbackData(id)).toBeNull();
    saveFallbackData(id, papers);
    expect(loadFallbackData(id)).toEqual(papers);
    expect(loadFallbackData('another')).toBeNull();
    saveFallbackData(id, []);
    expect(loadFallbackData(id)).toEqual([]);
  });

  it('does not treat malformed data as a fallback', () => {
    mkdirSync(dir);
    writeFileSync(join(dir, `${id}.json`), '[');
    expect(loadFallbackData(id)).toBeNull();
  });

  it('cannot select or overwrite files outside data', () => {
    mkdirSync(dir);
    const other = join(root, 'other.json');
    writeFileSync(other, '[]');
    for (const bad of ['../other', '..\\other', 'other.json', 'other\n']) {
      expect(loadFallbackData(bad)).toBeNull();
      expect(() => saveFallbackData(bad, papers)).toThrow('Invalid scholar_id');
    }
    expect(readFileSync(other, 'utf8')).toBe('[]');
  });

  it.each(['file', 'directory'])('refuses a linked %s for both reading and writing', kind => {
    const other = join(root, 'other');
    mkdirSync(other);
    const target = join(other, `${id}.json`);
    writeFileSync(target, '[]');
    if (kind === 'directory') {
      symlinkSync(other, dir, 'dir');
    } else {
      mkdirSync(dir);
      symlinkSync(target, join(dir, `${id}.json`));
    }
    expect(loadFallbackData(id)).toBeNull();
    expect(() => saveFallbackData(id, papers)).toThrow(/Invalid data/);
    expect(readFileSync(target, 'utf8')).toBe('[]');
  });
});
