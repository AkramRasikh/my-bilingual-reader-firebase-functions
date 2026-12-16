// Map by occurrence in source order. Ambiguous or incomplete analyses lose timing.
function spans(text: string, items: any[]) {
  let cursor = 0;
  const result = new Map<number, any>();
  for (const item of items) {
    if (!item?.surfaceForm) return new Map<number, any>();
    while (
      cursor < text.length &&
      /[\s\p{P}]/u.test(text[cursor]) &&
      !text.startsWith(item.surfaceForm, cursor)
    )
      cursor++;
    if (!text.startsWith(item.surfaceForm, cursor))
      return new Map<number, any>();
    result.set(cursor, item);
    cursor += item.surfaceForm.length;
  }
  return /^[\s\p{P}]*$/u.test(text.slice(cursor))
    ? result
    : new Map<number, any>();
}

export function preserveTiming(previous: any, fields: any) {
  if (
    !Array.isArray(previous?.vocab) ||
    !previous.vocab.some((w: any) => w.time != null)
  )
    return fields;
  if (
    fields.targetLang !== undefined &&
    fields.targetLang !== previous.targetLang
  )
    return { ...fields, vocab: null };
  if (!Array.isArray(fields.vocab)) return fields;
  const old = spans(previous.targetLang, previous.vocab);
  const vocab = fields.vocab.map(
    ({ surfaceForm, meaning, transliteration }: any) => ({
      surfaceForm,
      meaning,
      ...(transliteration ? { transliteration } : {}),
    }),
  );
  for (const [at, item] of spans(previous.targetLang, vocab)) {
    const match = old.get(at);
    if (match?.surfaceForm === item.surfaceForm) {
      for (const key of ['time', 'endTime', 'startEstimated', 'endEstimated'])
        if (match[key] != null) item[key] = match[key];
    }
  }
  return { ...fields, vocab };
}
