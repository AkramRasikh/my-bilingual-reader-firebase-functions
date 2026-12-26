// Salvage a model answer that skipped or misquoted some of the transcript.
// Everything returned still covers the source text exactly, in order. Whatever
// could not be recovered carries a review note instead of failing the batch.

export type Part = { start: number; end: number; row: any; review?: string };

const isSeparator = (c: string) => /^[\p{P}\p{Z}\s]$/u.test(c);
// Punctuation that belongs to the text after it, such as a speaker dash.
const opensText = (c: string) => /^[\p{Pd}\p{Ps}\p{Pi}]$/u.test(c);
const hasHan = (text: string) => /\p{Script=Han}/u.test(text);
const filled = (value: unknown): value is string =>
  typeof value === 'string' && !!value.trim();

/** Positions of the characters that are not punctuation or space. */
const lexical = (chars: string[]) =>
  chars.flatMap((c, i) => (isSeparator(c) ? [] : [i]));

/** Find text from a position, ignoring punctuation. Returns lexical indexes. */
function locate(
  chars: string[],
  positions: number[],
  text: unknown,
  from: number,
  wholeWords: boolean,
) {
  if (typeof text !== 'string') return null;
  const needle = Array.from(text).filter((c) => !isSeparator(c));
  if (!needle.length) return null;
  const inWord = (at: number) => at >= 0 && at < chars.length && !isSeparator(chars[at]);
  for (let at = from; at + needle.length <= positions.length; at++) {
    if (!needle.every((c, k) => chars[positions[at + k]] === c)) continue;
    const to = at + needle.length;
    if (
      wholeWords &&
      (inWord(positions[at] - 1) || inWord(positions[to - 1] + 1))
    )
      continue;
    return { from: at, to };
  }
  return null;
}

type Item = { surfaceForm: string; meaning: string; transliteration?: string };

function usable(item: any, romanized: boolean): item is Item {
  return (
    filled(item?.surfaceForm) &&
    filled(item.meaning) &&
    (!romanized || !hasHan(item.surfaceForm) || filled(item.transliteration))
  );
}

/** Cover the whole text, reusing known words where the model skipped a repeat. */
function fillVocab(
  text: string,
  items: any[],
  known: Map<string, Item>,
  romanized: boolean,
) {
  const chars = Array.from(text);
  const positions = lexical(chars);
  const vocab: Item[] = [];
  let missing = false;
  let cursor = 0;
  const fillRun = (run: string[]) => {
    const found: Item[] = [];
    for (let at = 0; at < run.length; ) {
      let size = run.length - at;
      let match: Item | undefined;
      // Spaced languages only reuse whole words.
      for (; size > 0 && !match; size--) {
        const surfaceForm = run.slice(at, at + size).join('');
        const item = known.get(surfaceForm.toLowerCase());
        if (item) match = { ...item, surfaceForm };
        if (!romanized) break;
      }
      if (!match) {
        const surfaceForm = run.join('');
        // A number or symbol explains itself, a word does not.
        const plain = !/\p{L}/u.test(surfaceForm);
        if (!plain) missing = true;
        vocab.push({ surfaceForm, meaning: plain ? surfaceForm : '?' });
        return;
      }
      found.push(match);
      at += Array.from(match.surfaceForm).length;
    }
    vocab.push(...found);
  };
  const fillUntil = (to: number) => {
    while (cursor < to) {
      const run = [chars[positions[cursor]]];
      while (
        ++cursor < to &&
        positions[cursor] === positions[cursor - 1] + 1
      )
        run.push(chars[positions[cursor]]);
      fillRun(run);
    }
  };
  for (const item of items) {
    if (!usable(item, romanized)) continue;
    const at = locate(chars, positions, item.surfaceForm, cursor, !romanized);
    if (!at) continue;
    fillUntil(at.from);
    vocab.push({
      ...item,
      surfaceForm: chars
        .slice(positions[at.from], positions[at.to - 1] + 1)
        .join(''),
    });
    cursor = at.to;
  }
  fillUntil(positions.length);
  return { vocab, missing };
}

/** Null when nothing in the answer matches the source. */
export function repair(
  text: string,
  result: any,
  romanized: boolean,
): Part[] | null {
  if (!Array.isArray(result?.utterances)) return null;
  const chars = Array.from(text);
  const positions = lexical(chars);
  const itemsOf = (row: any) => (Array.isArray(row?.vocab) ? row.vocab : []);
  const remember = (items: any[], into = new Map<string, Item>()) => {
    for (const item of items)
      if (usable(item, romanized))
        into.set(item.surfaceForm.trim().toLowerCase(), item);
    return into;
  };
  const shared = remember(result.utterances.flatMap(itemsOf));

  const found: { from: number; to: number; row?: any }[] = [];
  let cursor = 0;
  for (const row of result.utterances) {
    const at = locate(chars, positions, row?.text, cursor, !romanized);
    if (!at) continue;
    if (at.from > cursor) found.push({ from: cursor, to: at.from });
    found.push({ ...at, row });
    cursor = at.to;
  }
  if (!cursor) return null;
  if (cursor < positions.length)
    found.push({ from: cursor, to: positions.length });

  // Share the punctuation between neighbours, so nothing is left uncovered.
  let start = 0;
  return found.map(({ from, to, row }, i) => {
    let end = positions[to - 1] + 1;
    const limit = i + 1 < found.length ? positions[to] : chars.length;
    while (end < limit && (limit === chars.length || !opensText(chars[end])))
      end++;
    let a = start;
    let b = end;
    start = end;
    while (/\s/u.test(chars[a])) a++;
    while (/\s/u.test(chars[b - 1])) b--;
    const source = chars.slice(a, b).join('');
    const { vocab, missing } = fillVocab(
      source,
      itemsOf(row),
      remember(itemsOf(row), new Map(shared)),
      romanized,
    );
    const annotated =
      ['baseLang', 'meaning', 'sentenceStructure'].every((k) =>
        filled(row?.[k]),
      ) &&
      (!romanized || !hasHan(source) || filled(row.transliteration));
    return {
      start: a,
      end: b,
      row: { ...row, text: source, vocab },
      ...(!annotated
        ? { review: 'The analysis skipped this line. Add or check its translation.' }
        : missing
          ? { review: 'Some words are missing from the breakdown (marked ?).' }
          : {}),
    };
  });
}
