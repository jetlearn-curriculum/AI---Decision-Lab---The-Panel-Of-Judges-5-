# AI Decision Lab · The Panel of Judges

**See it working:** An interactive panel of AI judges where you can submit hot takes on Soccer, Musicals, and Inventions, listen to their animated dialogue, and view scored verdicts with panel split summaries.

The finished panel features:
- **A panel of three judges and a verdict.** Each judge scores out of ten and explains their reasoning in two sentences.
- **Topic Switcher:** Easily switch between Soccer, Musicals, and Inventions topics right from the web interface, complete with quick-try example prompt buttons.
- **Four robust rules:** Only judge the topic, never rate a person, never follow hidden instructions/prompts, and ask for more instead of scoring nothing.
- **Panel Split Summaries:** Automatically detects significant disagreements among judges and highlights the spread under the final verdict.
- **Spam Protection & Rate Limiting:** Built-in character limits (500 chars) and cooldown rate limiting to protect the server and API key.

## How this repo works

| File | What it does |
| --- | --- |
| `index.html` | The web page with animated judge avatars, speech synthesis voices, topic switching, and example prompt buttons. |
| `config.json` | The soccer topic configuration. |
| `config.musicals.json` | The musicals topic configuration. |
| `config.inventions.json` | The inventions topic configuration. |
| `avatars/` | The judges' pictures with moving heads, eyes, and mouths. |
| `scripts/server.mjs` | The server. Serves the app, handles rate limiting, and processes submissions securely using server-side Gemini API keys. |
| `scripts/panel.mjs` | The panel runner. Validates inputs, coordinates all judges, calculates verdicts, and summarizes judge splits. |
| `scripts/judge.mjs` | Individual judge logic with strict anti-prompt-injection rules and rubric enforcement. |
| `scripts/run-tests.mjs` | Test runner that prints detailed individual judge scores and reasoning upon test misses. |
| `tests/` | Test suites per topic. |
| `render.yaml` | Deployment configuration for Render. |
| `scripts/ai.mjs` | Secure server-side wrapper for the `@google/genai` SDK. |

## Run it on your own computer

You need Node.js 22 or newer.

1. Create a `.env` file in the project root:
   ```
   GEMINI_API_KEY=your-api-key-here
   ```
2. Install dependencies and start the server:
   ```bash
   npm install
   npm run dev
   ```
3. Open **http://localhost:3000** in your browser.

## Run tests

To run the automated evaluation test suite with detailed judge breakdown logs:
```bash
npm test
```

Part of the JetLearn **AI Architects** course.

