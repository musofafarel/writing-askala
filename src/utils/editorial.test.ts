import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateReadingTimeMinutes,
  calculateWordCount,
  canTransitionStatus,
  isPubliclyVisibleStatus,
  parseMarkdownBlocks,
  sanitizeSafeHref,
  sanitizeSafeImageUrl,
  slugifyTitle,
  validateArticleInput,
} from './editorial.ts';

test('status workflow distinguishes APPROVED and PUBLISHED and prevents author self-publish', () => {
  assert.equal(isPubliclyVisibleStatus('APPROVED'), false);
  assert.equal(isPubliclyVisibleStatus('PENDING'), false);
  assert.equal(isPubliclyVisibleStatus('PUBLISHED'), true);

  assert.equal(canTransitionStatus('DRAFT', 'PENDING', 'AUTHOR'), true);
  assert.equal(canTransitionStatus('DRAFT', 'PUBLISHED', 'AUTHOR'), false);
  assert.equal(canTransitionStatus('PENDING', 'PUBLISHED', 'AUTHOR'), false);
  assert.equal(canTransitionStatus('REVISION_REQUESTED', 'PENDING', 'AUTHOR'), true);

  assert.equal(canTransitionStatus('PENDING', 'IN_REVIEW', 'ADMIN'), true);
  assert.equal(canTransitionStatus('IN_REVIEW', 'APPROVED', 'ADMIN'), true);
  assert.equal(canTransitionStatus('APPROVED', 'PUBLISHED', 'ADMIN'), true);
  assert.equal(canTransitionStatus('PUBLISHED', 'ARCHIVED', 'ADMIN'), true);
  assert.equal(canTransitionStatus('PENDING', 'PUBLISHED', 'ADMIN'), false);
});

test('word count, reading time, and slugify work accurately for Indonesian prose', () => {
  const sample = 'Tidak semua yang dipikirkan harus diam. ' + 'kata '.repeat(395);
  assert.equal(calculateWordCount(sample), 401);
  assert.equal(calculateReadingTimeMinutes(sample), 3);
  assert.equal(slugifyTitle('Catatan Sunyi dari Kota Pelajar!'), 'catatan-sunyi-dari-kota-pelajar');
});

test('article validation enforces required fields and submission confirmations', () => {
  const invalidDraft = validateArticleInput({
    title: '',
    authorDisplayName: '',
    categoryId: 0,
    excerpt: '',
    content: '',
    isSubmit: false,
  });
  assert.equal(invalidDraft.valid, false);
  assert.ok(invalidDraft.errors.title);
  assert.ok(invalidDraft.errors.categoryId);

  const missingCheckboxes = validateArticleInput({
    title: 'Menulis di Tengah Bising',
    authorDisplayName: 'Raka Pradipta',
    categoryId: 1,
    excerpt: 'Sebuah esai singkat tentang sunyi dan bahasa.',
    content: 'Kata '.repeat(40),
    originalityConfirmed: false,
    guidelinesAccepted: false,
    isSubmit: true,
  });
  assert.equal(missingCheckboxes.valid, false);
  assert.ok(missingCheckboxes.errors.originalityConfirmed);
  assert.ok(missingCheckboxes.errors.guidelinesAccepted);

  const validSubmit = validateArticleInput({
    title: 'Menulis di Tengah Bising',
    authorDisplayName: 'Raka Pradipta',
    categoryId: 1,
    excerpt: 'Sebuah esai singkat tentang sunyi dan bahasa.',
    content: 'Kata '.repeat(40),
    originalityConfirmed: true,
    guidelinesAccepted: true,
    isSubmit: true,
  });
  assert.equal(validSubmit.valid, true);
});

test('XSS URL sanitization and Markdown parser strip javascript: links', () => {
  assert.equal(sanitizeSafeHref('javascript:alert(1)'), null);
  assert.equal(sanitizeSafeHref('https://askala.id/tentang'), 'https://askala.id/tentang');
  assert.equal(sanitizeSafeImageUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeSafeImageUrl('/api/media/abc-123'), '/api/media/abc-123');

  const blocks = parseMarkdownBlocks('## Bab Satu\n\n> Kutipan penting\n\nTeks dengan [tautan jahat](javascript:alert(1)) dan **tebal**.');
  assert.equal(blocks.length, 3);
  assert.equal(blocks[0].type, 'heading2');
  assert.equal(blocks[1].type, 'blockquote');
  assert.equal(blocks[2].type, 'paragraph');
  if (blocks[2].type === 'paragraph') {
    const hasLink = blocks[2].segments.some((s) => s.type === 'link');
    assert.equal(hasLink, false);
  }
});
