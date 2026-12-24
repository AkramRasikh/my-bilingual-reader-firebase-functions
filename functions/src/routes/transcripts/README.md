# Precise transcript analysis (Chinese, French)

Exported HTTP function analyseTranscriptBatch uses the existing model credentials.
Configure TRANSCRIPT_BATCH_KEY privately in the Functions environment and use the
same server-only key in the local reader. The endpoint rejects missing keys.
Use the emulator URL or the URL printed by deployment for TRANSCRIPT_BATCH_URL.
Validate the integration on an unsaved draft before enabling publication.
This function does not write to the database. The existing breakdownSentence
function also needs its updated code when publishing timed content so that it
preserves timing on unchanged vocabulary spans.
