jest.mock('../../ai-utils', () => ({ completeChatWithFallback: jest.fn() }));
import { completeChatWithFallback } from '../../ai-utils';
import { analyseBatch } from './analyse';

const model = completeChatWithFallback as jest.Mock;
beforeEach(() => model.mockReset());
const word = (surfaceForm: string) => ({
  surfaceForm,
  meaning: 'm-' + surfaceForm,
  transliteration: 'p-' + surfaceForm,
});
const row = (text: string, words: string[]) => ({
  text,
  baseLang: 'b',
  meaning: 'm',
  sentenceStructure: 's',
  transliteration: 't',
  vocab: words.map(word),
});
const reply = (...utterances: any[]) =>
  model.mockResolvedValueOnce(JSON.stringify({ utterances }));
const run = (text: string, language = 'chinese') =>
  analyseBatch({ language, cues: [{ start: 5, text }] }) as Promise<any>;
const words = (r: any) => r.vocab.map((w: any) => w.surfaceForm);
// What the reader checks: exact, ordered coverage of text and words.
const expectCovered = (text: string, rows: any[]) => {
  const chars = Array.from(text);
  let at = 5;
  for (const r of rows) {
    expect(chars.slice(at - 5, r.start - 5).join('').trim()).toBe('');
    expect(chars.slice(r.start - 5, r.end - 5).join('')).toBe(r.targetLang);
    let w = r.start;
    for (const v of r.vocab) {
      expect(chars.slice(w - 5, v.start - 5).join('')).toMatch(/^[\p{P}\s]*$/u);
      expect(chars.slice(v.start - 5, v.end - 5).join('')).toBe(v.surfaceForm);
      w = v.end;
    }
    expect(chars.slice(w - 5, r.end - 5).join('')).toMatch(/^[\p{P}\s]*$/u);
    at = r.end;
  }
  expect(chars.slice(at - 5).join('').trim()).toBe('');
};

test('fills skipped stutters and repeats without asking again', async () => {
  const text = '你...你要检讨我你干嘛你干嘛';
  reply(row('你...你要检讨我', ['你', '要', '检讨', '我']), row('你干嘛你干嘛', ['你', '干嘛']));
  const { status, data } = await run(text);
  expect(status).toBe(200);
  expectCovered(text, data.utterances);
  expect(words(data.utterances[0])).toEqual(['你', '你', '要', '检讨', '我']);
  expect(words(data.utterances[1])).toEqual(['你', '干嘛', '你', '干嘛']);
  expect(data.utterances.some((r: any) => r.review)).toBe(false);
  expect(model).toHaveBeenCalledTimes(1);
});

test('restores dropped speaker dashes', async () => {
  const text = '-你失职啊-等一下321';
  reply(row('你失职啊', ['你', '失职', '啊']), row('等一下321', ['等一下']));
  const { data } = await run(text);
  expectCovered(text, data.utterances);
  expect(data.utterances.map((r: any) => r.targetLang)).toEqual(['-你失职啊', '-等一下321']);
  expect(model).toHaveBeenCalledTimes(1);
});

test('asks again about only the skipped line', async () => {
  const text = '你好台湾自由再见';
  reply(row('你好', ['你好']), row('再见', ['再见']));
  reply(row('台湾自由', ['台湾', '自由']));
  const { data } = await run(text);
  expectCovered(text, data.utterances);
  expect(data.utterances.map((r: any) => r.targetLang)).toEqual(['你好', '台湾自由', '再见']);
  expect(data.utterances.some((r: any) => r.review)).toBe(false);
  const asked = JSON.parse(model.mock.calls[1][0].messages[1].content);
  expect(asked.cues).toMatchObject([{ start: 7, text: '台湾自由' }]);
});

test('flags only the line that stays incomplete, even if the retry fails', async () => {
  const text = '你好台湾自由再见';
  reply(row('你好', ['你好']), row('再见', ['再见']));
  model.mockRejectedValueOnce(Error('down'));
  const { status, data } = await run(text);
  expect(status).toBe(200);
  expectCovered(text, data.utterances);
  expect(data.utterances.map((r: any) => !!r.review)).toEqual([false, true, false]);
  expect(data.utterances[1].baseLang).toBe('');
});

test('French repeats reuse whole words only', async () => {
  const text = 'Je la vois. Je a. ';
  reply(row('Je la vois.', ['Je', 'la', 'vois']), row('Je a.', ['a']));
  const { data } = await run(text, 'french');
  expectCovered(text, data.utterances);
  expect(words(data.utterances[1])).toEqual(['Je', 'a']);
});

test('retries an unusable answer once, then reports failure', async () => {
  model.mockResolvedValue('not json');
  expect((await run('你好')).status).toBe(422);
  expect(model).toHaveBeenCalledTimes(2);
});

const cuesOf = (texts: string[]) => {
  let start = 5;
  return texts.map((text) => {
    const cue = { start, text };
    start += Array.from(text).length;
    return cue;
  });
};
// Answers each request properly, one row per cue.
const goodAnswer = async ({ messages }: any) =>
  JSON.stringify({
    utterances: JSON.parse(messages[1].content).cues.map((c: any) =>
      row(c.text, [c.text]),
    ),
  });
const lines = ['台湾难道不是一个国家', '你拿过去干嘛', '来我请教你一下', '来回答我的问题', '我们的工作室很小', '听不懂了啦', '鼻孔里面有蟑螂'];

test('splits a giant merged line and asks again in halves', async () => {
  const text = lines.join('');
  reply(row(text, lines));
  model.mockImplementation(goodAnswer);
  const { data } = (await analyseBatch({ language: 'chinese', cues: cuesOf(lines) })) as any;
  expectCovered(text, data.utterances);
  expect(data.utterances.map((r: any) => r.targetLang)).toEqual(lines);
  expect(model).toHaveBeenCalledTimes(3);
});

test('keeps a translated giant line when asking again fails', async () => {
  const text = lines.join('');
  reply(row(text, lines));
  model.mockRejectedValue(Error('down'));
  const { status, data } = (await analyseBatch({ language: 'chinese', cues: cuesOf(lines) })) as any;
  expect(status).toBe(200);
  expect(data.utterances).toHaveLength(1);
  expect(data.utterances[0].review).toBeUndefined();
});

test('an answer matching only a scrap does not leave the rest untranslated', async () => {
  const text = lines.join('');
  reply(row('不是', ['不是']));
  model.mockImplementation(goodAnswer);
  const { data } = (await analyseBatch({ language: 'chinese', cues: cuesOf(lines) })) as any;
  expectCovered(text, data.utterances);
  expect(data.utterances.some((r: any) => r.review)).toBe(false);
});
