// Keep stdout reserved for a single response, including during provider fallback.
console.log = console.error;
async function main() {
  const { analyseBatch } = require('./analyse') as typeof import('./analyse');
  let input = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) input += chunk;
  const result = await analyseBatch(JSON.parse(input));
  process.stdout.write(JSON.stringify(result));
}
main().catch(() => {
  process.exitCode = 1;
});
