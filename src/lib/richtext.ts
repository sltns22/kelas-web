/**
 * Format teks sederhana untuk isi website sekolah. Tanpa HTML, jadi aman ditampilkan.
 * Disalin dari kelas-frontend/src/lib/richtext.ts (bagian pembaca saja) agar hasilnya sama dengan pratinjau admin.
 *
 *   ## Judul bagian     -> judul
 *   - butir             -> daftar (baris "- " yang berurutan menjadi satu daftar)
 *   teks biasa          -> paragraf (dipisah baris kosong; baris baru di dalam paragraf dipertahankan)
 */

export type Block =
  | { type: 'heading'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'paragraph'; text: string };

// Tanda harus diikuti spasi (atau berdiri sendiri), jadi "#1" dan "-5" tetap teks biasa.
const HEADING = /^#{1,3}(?:[ \t]+(.*))?$/;
const LIST_ITEM = /^[-*](?:[ \t]+(.*))?$/;

/** Mengubah teks menjadi blok. Baris "##" atau "-" tanpa isi diabaikan. */
export function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];

  const flush = () => {
    if (paragraph.length > 0) blocks.push({ type: 'paragraph', text: paragraph.join('\n') });
    if (list.length > 0) blocks.push({ type: 'list', items: list });
    paragraph = [];
    list = [];
  };

  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim();
    if (line === '') {
      flush();
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      flush();
      const content = heading[1]?.trim() ?? '';
      if (content) blocks.push({ type: 'heading', text: content });
      continue;
    }
    const item = LIST_ITEM.exec(line);
    if (item) {
      if (paragraph.length > 0) flush();
      const content = item[1]?.trim() ?? '';
      if (content) list.push(content);
      continue;
    }
    if (list.length > 0) flush();
    paragraph.push(line);
  }
  flush();
  return blocks;
}

/** Teks polos tanpa tanda format, misalnya untuk ringkasan atau hitungan kata. */
export function plainText(text: string): string {
  return parseBlocks(text)
    .map((b) => (b.type === 'list' ? b.items.join(' ') : b.text.replace(/\n/g, ' ')))
    .join(' ');
}

/** Paragraf pertama sebagai ringkasan, dipotong di batas kata. */
export function firstParagraph(text: string, maxLength: number): string {
  const block = parseBlocks(text).find((b) => b.type === 'paragraph');
  if (!block || block.type !== 'paragraph') return '';
  return truncate(block.text.replace(/\n/g, ' '), maxLength);
}

export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > maxLength / 2 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:]+$/, '')}…`;
}
