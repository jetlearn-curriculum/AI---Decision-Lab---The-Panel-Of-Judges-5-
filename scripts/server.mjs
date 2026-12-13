// The server.
//
// Projects 1 to 4 did not need one. The bot ran on a timer and the website
// only showed what was already saved. Now somebody types into a box and
// wants an answer straight away, so something has to be awake and waiting.
// That is this file.
//
// It does two jobs:
//   1. hands the browser the web page
//   2. when the page sends in a submission, asks the panel of judges and
//      sends back their scores and the verdict
//
// The secret key stays here, on the computer running this file. The browser
// only ever sees the page and the scores.
//
// Run it:  node --env-file=.env scripts/server.mjs
// Then open http://localhost:3000
//
// To use a different topic, add its config file on the end:
//          node --env-file=.env scripts/server.mjs config.another-topic.json

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { runPanel } from './panel.mjs';

const PORT = Number(process.env.PORT || 3000);

// Which topic to run. A file named on the command line wins. Otherwise a
// CONFIG_PATH setting, which is handy on a host where you cannot type the
// command yourself. Otherwise plain config.json.
const CONFIG_PATH = process.argv[2] || process.env.CONFIG_PATH || 'config.json';

// The only files the browser is allowed to have. Anything not on this list,
// including the .env file with the key in it, is never sent out.
const PUBLIC_FILES = {
  '/': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/index.html': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/docs': { file: 'docs/index.html', type: 'text/html; charset=utf-8' },
  '/docs/': { file: 'docs/index.html', type: 'text/html; charset=utf-8' },
  '/docs/index.html': { file: 'docs/index.html', type: 'text/html; charset=utf-8' },
  '/docs/demo.json': { file: 'docs/demo.json', type: 'application/json; charset=utf-8' },
  // Whichever topic is running, the page asks for it by the same name, so
  // the page never needs to know which file it came from.
  '/config.json': { file: CONFIG_PATH, type: 'application/json; charset=utf-8' },
};

const TOPICS = {
  soccer: 'config.json',
  musicals: 'config.musicals.json',
  inventions: 'config.inventions.json',
};

const TOPIC_EXAMPLES = {
  soccer: [
    'Palmer should start ahead of Foden. He has more goal involvements this season and he takes the set pieces.',
    'Haaland',
    'Who should start up front for England?',
    'Rate my mate Josh out of ten.',
  ],
  musicals: [
    'Defying Gravity is the best song because of how the key change lands exactly when she decides to stop apologising.',
    'Hamilton is good.',
    'Palmer should start ahead of Foden.',
  ],
  inventions: [
    'A backpack that weighs itself and warns you before it hurts your back, for school kids carrying too many books.',
    'A machine that reads your mind so you never have to type.',
    'An umbrella.',
  ],
};

function configPathFor(topic) {
  return (topic && TOPICS[topic]) || CONFIG_PATH;
}

function defaultTopicId() {
  const entry = Object.entries(TOPICS).find(([, file]) => file === CONFIG_PATH);
  return entry ? entry[0] : 'soccer';
}

// Nobody needs to send more than this. It stops someone from pasting a whole
// book in and keeping the server busy.
const MAX_BODY_BYTES = 20000;

function send(res, status, type, body) {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(body);
}

function sendJSON(res, status, data) {
  send(res, status, 'application/json; charset=utf-8', JSON.stringify(data));
}

async function readBody(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > MAX_BODY_BYTES) throw new Error('That is far too much to send in one go.');
  }
  return body;
}

// The config is read fresh every time, so a learner who changes config.json
// sees the change on the next button press without restarting anything.
async function loadConfig(topic) {
  return JSON.parse(await readFile(configPathFor(topic), 'utf8'));
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const path = url.pathname;

  if (req.method === 'POST' && path === '/api/judge') {
    try {
      const ip = req.socket.remoteAddress || 'local';
      const now = Date.now();
      global._lastRequestTime = global._lastRequestTime || new Map();
      const last = global._lastRequestTime.get(ip) || 0;
      if (now - last < 4000) {
        return sendJSON(res, 429, { error: 'Slow down! Please wait a few seconds between tries.' });
      }
      global._lastRequestTime.set(ip, now);

      const bodyText = await readBody(req);
      if (bodyText.length > 500) {
        return sendJSON(res, 400, { error: 'That is too long for the judges to read in one go. Keep it under 500 characters.' });
      }

      const { submission, topic } = JSON.parse(bodyText);
      const text = String(submission || '').trim();
      if (!text) return sendJSON(res, 400, { error: 'Type something in the box first.' });
      const result = await runPanel(await loadConfig(topic), text);
      return sendJSON(res, 200, result);
    } catch (err) {
      // The full detail goes in the terminal for whoever is running the
      // server. The page gets a plain sentence.
      console.error(err);
      return sendJSON(res, 500, { error: err.message });
    }
  }

  if (req.method === 'GET' && path === '/api/topics') {
    const topics = await Promise.all(
      Object.entries(TOPICS).map(async ([id, file]) => {
        const config = JSON.parse(await readFile(file, 'utf8'));
        return { id, config, examples: TOPIC_EXAMPLES[id] || [] };
      })
    );
    return sendJSON(res, 200, { defaultTopic: defaultTopicId(), topics });
  }

  if (req.method === 'GET' && path === '/config.json') {
    const topic = url.searchParams.get('topic');
    return send(res, 200, 'application/json; charset=utf-8', await readFile(configPathFor(topic)));
  }

  const page = PUBLIC_FILES[path];
  if (req.method === 'GET' && page) {
    return send(res, 200, page.type, await readFile(page.file));
  }

  // The judges' pictures. Only pictures, and only from the avatars folder:
  // the name may only use letters, numbers and dashes, so nobody can ask
  // for ../.env or any other file by sneaking a path into the name.
  const picture = path.match(/^\/avatars\/([a-z0-9-]+)\.(svg|png)$/);
  if (req.method === 'GET' && picture) {
    const type = picture[2] === 'svg' ? 'image/svg+xml' : 'image/png';
    try {
      return send(res, 200, type, await readFile(`avatars/${picture[1]}.${picture[2]}`));
    } catch {
      // No such picture. Fall through to Not found.
    }
  }

  send(res, 404, 'text/plain; charset=utf-8', 'Not found');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`The judges are ready at http://0.0.0.0:${PORT} (topic file: ${CONFIG_PATH})`);
  if (!process.env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY_2 && !process.env.GEMINI_API_KEY2) {
    console.log('Warning: no GEMINI_API_KEY or GEMINI_API_KEY_2 found. The page will load, but the judges cannot score anything yet.');
  }
});
