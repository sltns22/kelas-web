import assert from 'node:assert/strict';
import { test } from 'node:test';
import { collectAll } from './collect.ts';

test('collectAll mengambil semua halaman sampai total', async () => {
  const data = Array.from({ length: 7 }, (_, i) => i);
  const pages: number[] = [];
  const items = await collectAll(async (page) => {
    pages.push(page);
    return { items: data.slice((page - 1) * 3, page * 3), total: data.length, page, pageSize: 3 };
  });
  assert.deepEqual(items, data);
  assert.deepEqual(pages, [1, 2, 3]);
});

test('collectAll berhenti saat halaman kosong', async () => {
  const items = await collectAll(async (page) => ({ items: [], total: 10, page, pageSize: 3 }));
  assert.deepEqual(items, []);
});
