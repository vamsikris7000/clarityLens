# ClarityLens

ClarityLens is a chatbot prototype for exploring a reply while keeping the original conversation in view. When an answer introduces an unfamiliar term or leaves a detail unclear, you can look it up or ask a follow-up without losing your place. The app lets you compare three ways to do that using the same conversation.

## The three interfaces

1. **Reply lens** puts a magnifying glass beneath each assistant reply. It opens an inline Google Search panel with an editable query based on the question that prompted that reply. Use it to revisit any answer in the conversation.
2. **Chat lens** puts one magnifying glass in the bottom-right corner. It opens a compact Google Search panel above the composer and starts with the latest answered question.
3. **Side questions** shows suggested follow-ups in a separate panel. Selecting one displays a concise answer there using the main conversation as context. On smaller screens, the panel sits below the conversation.

Switch between layouts using the buttons above the chat. The main conversation stays in place.

## Code structure

- **`index.html`** defines the page, layout switcher, chat composer, side panel, and API Setup Guide.
- **`styles.css`** controls the look and responsive layout of the conversation, search panels, and side questions.
- **`app.js`** handles chat messages, layout switching, search interactions, side questions, and the prewritten demo exchange.
- **`server.mjs`** is the Node.js server. It serves the app, reports which services are configured through `GET /api/status`, sends chat and side-question requests through `POST /api/chat`, and fetches Google results through `POST /api/search`. API credentials stay on the server.
- **`.env.example`** lists the settings for the chat and search providers. Copy it to a private `.env` file to configure live services.

## Research Aim: Which Interface Helps Users Get Clarification Fastest?
ClarityLens compares three ways to get clarification during a chatbot conversation: a lens beneath each reply, a single lens at the chat level, and a panel of suggested follow-up questions. The main research question is which interface helps users reach a correct understanding in the least time?

The primary measure is the time from reading the original reply to correctly answering a question that requires clarification. We also track the number of clicks and searches, plus whether users can resume the original task. This lets us compare speed while checking that users actually understood the answer.

## Connect live APIs

Copy `.env.example` to `.env` beside `server.mjs`. You can configure either service independently. The **API Setup Guide** in the app header also explains these settings.

- **Chat and side questions** use an OpenAI-compatible chat completions endpoint. Set `CHAT_API_URL`, `CHAT_MODEL`, and `CHAT_API_KEY`.
- **Google Search in both lens layouts** uses the [Bright Data Google SERP API](https://brightdata.com/products/serp-api/google-search). Set `BRIGHT_DATA_API_KEY` and `BRIGHT_DATA_SERP_ZONE`.

From the app folder, start the server with Node.js 20 or later.

```sh
node --env-file=.env server.mjs
```

Open `http://127.0.0.1:3000` in your browser. Restart the server after editing `.env`. Keep `.env` private and commit only the placeholder template.
