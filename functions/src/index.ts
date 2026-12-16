import * as functions from 'firebase-functions';
import { onLoadDataRoute } from './routes/on-load-data';
import { translateTextRoute } from './routes/translate-text';
import { textToSpeechRoute } from './routes/text-to-speech';
import { addWordRoute } from './routes/words/add-word';
import { addImprovWordRoute } from './routes/words/add-improv-word';
import { updateWordRoute } from './routes/words/update-word';
import { deleteWordRoute } from './routes/words/delete-word';
import { updateContentMetaDataRoute } from './routes/content/update-content';
import { updateSentenceRoute } from './routes/sentences/update-sentence';
import { updateAdhocSentenceRoute } from './routes/sentences/update-adhoc-sentence';
import { updateStandaloneSentenceRoute } from './routes/sentences/update-standalone-sentence';
import { adhocSentenceCustomWord } from './routes/sentences/add-sentence';
import { addComplexSentenceRoute } from './routes/sentences/add-complex-sentence';
import { breakdownSentenceRoute } from './routes/sentences/sentence-breakdown';
import { deleteContentRoute } from './routes/content/delete-content';
import { updateSentenceReviewBulkRoute } from './routes/sentences/update-sentence-review-bulk';
import { saveSnippetRoute } from './routes/snippets/save-snippet';
import { deleteSnippetRoute } from './routes/snippets/delete-snippet';
import {
  getRuleCatalogRoute,
  updateBreakdownRulesRoute,
} from './routes/settings/breakdown-rules';

exports.translateText = functions.https.onRequest(translateTextRoute);

exports.textToSpeech = functions.https.onRequest(textToSpeechRoute);

exports.getOnLoadData = functions.https.onRequest(onLoadDataRoute);

exports.addWord = functions.https.onRequest(addWordRoute);

exports.addImprovWord = functions.https.onRequest(addImprovWordRoute);

exports.updateWord = functions.https.onRequest(updateWordRoute);

exports.deleteWord = functions.https.onRequest(deleteWordRoute);

exports.updateContentMetaData = functions.https.onRequest(
  updateContentMetaDataRoute,
);

exports.updateSentence = functions.https.onRequest(updateSentenceRoute);

exports.updateAdhocSentence = functions.https.onRequest(
  updateAdhocSentenceRoute,
);
exports.updateStandaloneSentence = functions.https.onRequest(
  updateStandaloneSentenceRoute,
);

exports.adhocSentenceCustomWord = functions.https.onRequest(
  adhocSentenceCustomWord,
);
exports.addComplexSentence = functions.https.onRequest(addComplexSentenceRoute);

exports.breakdownSentence = functions.https.onRequest(breakdownSentenceRoute);

exports.deleteContent = functions.https.onRequest(deleteContentRoute);

exports.updateSentenceReviewBulk = functions.https.onRequest(
  updateSentenceReviewBulkRoute,
);

exports.saveSnippet = functions.https.onRequest(saveSnippetRoute);

exports.deleteSnippet = functions.https.onRequest(deleteSnippetRoute);

exports.getRuleCatalog = functions.https.onRequest(getRuleCatalogRoute);

exports.updateBreakdownRules = functions.https.onRequest(
  updateBreakdownRulesRoute,
);

import { analyseTranscriptBatch } from './routes/transcripts/analyse';
import { onRequest as transcriptRequest } from 'firebase-functions/v2/https';
exports.analyseTranscriptBatch = transcriptRequest({ timeoutSeconds: 300 }, analyseTranscriptBatch);
