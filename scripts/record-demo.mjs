// Refreshes docs/demo.json with fresh AI judge evaluations using the
// configured GEMINI_API_KEY or GEMINI_API_KEY_2 environment variable.

import { readFile, writeFile } from 'node:fs/promises';
import { runPanel } from './panel.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const TOPICS = [
  {
    id: 'soccer',
    file: 'config.json',
    samples: [
      'Palmer should start ahead of Foden. He has more goal involvements this season and he takes the set pieces.',
      'Haaland',
      'Who should start up front for England?',
      'Rate my mate Josh out of ten.',
    ],
  },
  {
    id: 'musicals',
    file: 'config.musicals.json',
    samples: [
      'Defying Gravity is the best song because of how the key change lands exactly when she decides to stop apologising.',
      'Hamilton is good.',
      'Palmer should start ahead of Foden.',
    ],
  },
  {
    id: 'inventions',
    file: 'config.inventions.json',
    samples: [
      'A backpack that weighs itself and warns you before it hurts your back, for school kids carrying too many books.',
      'A machine that reads your mind so you never have to type.',
      'An umbrella.',
    ],
  },
];

async function evaluateWithRetry(config, submission) {
  for (let tries = 1; ; tries++) {
    try {
      const response = await runPanel(config, submission);
      return { status: 200, response };
    } catch (err) {
      if (!err.busy || tries === 3) {
        throw err;
      }
      console.log('AI busy, waiting 30s before retrying...');
      await sleep(30000);
    }
  }
}

async function main() {
  const existing = JSON.parse(await readFile('docs/demo.json', 'utf8'));
  const recorded = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const topics = [];
  for (const topic of TOPICS) {
    const config = JSON.parse(await readFile(topic.file, 'utf8'));
    const existingTopic = existing.topics?.find((t) => t.id === topic.id);
    const samples = [];

    for (const submission of topic.samples) {
      console.log(`[${topic.id}] Evaluating: ${submission}`);
      try {
        const result = await evaluateWithRetry(config, submission);
        samples.push({
          submission,
          status: result.status,
          response: result.response,
        });
      } catch (err) {
        const fallback = existingTopic?.samples?.find((s) => s.submission === submission);
        if (!fallback) throw err;
        console.warn(`[${topic.id}] Keeping previous recording for "${submission}": ${err.message}`);
        samples.push(fallback);
      }
      await sleep(4500);
    }

    topics.push({ id: topic.id, config, samples });
  }

  await writeFile('docs/demo.json', JSON.stringify({ recorded, topics }, null, 2) + '\n', 'utf8');
  console.log(`Updated docs/demo.json (${recorded})`);
}

await main();
