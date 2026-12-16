jest.mock('../../ai-utils', () => ({ completeChatWithFallback: jest.fn() }));
import { completeChatWithFallback } from '../../ai-utils';
import { validate, analyseTranscriptBatch } from './analyse';
import { preserveTiming } from './preserve';
const word = { surfaceForm: '对', meaning: 'yes', transliteration: 'duì' };
const row = {
  text: '对对',
  baseLang: 'yes',
  meaning: 'agree',
  sentenceStructure: 'yes + yes',
  transliteration: 'duì duì',
  vocab: [word, word],
};
const result = { utterances: [row] };
test('ordered repeated words, changed count and nonzero offset', async () => {
  process.env.TRANSCRIPT_BATCH_KEY = 'test';
  (completeChatWithFallback as jest.Mock).mockResolvedValueOnce(
    JSON.stringify(result),
  );
  const res: any = {
    json: jest.fn(),
    status: jest.fn().mockReturnThis(),
    sendStatus: jest.fn(),
  };
  await analyseTranscriptBatch(
    {
      method: 'POST',
      get: () => 'test',
      body: {
        language: 'chinese',
        cues: [
          { start: 7, text: '对' },
          { start: 8, text: '对' },
        ],
      },
    } as any,
    res,
  );
  expect(res.json.mock.calls[0][0].utterances).toMatchObject([
    {
      start: 7,
      end: 9,
      vocab: [
        { start: 7, end: 8 },
        { start: 8, end: 9 },
      ],
    },
  ]);
  expect(completeChatWithFallback).toHaveBeenCalledTimes(1);
});
test('reject hallucinations, duplicate text and incomplete vocab', () => {
  expect(() => validate('对', result)).toThrow();
  expect(() => validate('对对对', result)).toThrow();
  expect(() =>
    validate('对对', { utterances: [{ ...row, vocab: [word] }] }),
  ).toThrow();
  expect(() =>
    validate('对对', { utterances: [{ ...row, text: '不对' }] }),
  ).toThrow();
});
test('preserve unchanged occurrences and drop stale timings', () => {
  const old = {
    targetLang: '对对对',
    vocab: [0, 1, 2].map((time) => ({
      ...word,
      time,
      endTime: time + 0.5,
      startEstimated: false,
    })),
  };
  const updated = preserveTiming(old, {
    vocab: [{ ...word, surfaceForm: '对对' }, word],
  });
  expect(updated.vocab[0].time).toBeUndefined();
  expect(updated.vocab[1]).toMatchObject({ time: 2, startEstimated: false });
  expect(preserveTiming(old, { targetLang: '不' }).vocab).toBeNull();
});
