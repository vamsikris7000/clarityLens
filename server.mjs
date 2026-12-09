import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const {
  CHAT_API_URL, CHAT_API_KEY, CHAT_MODEL, BRIGHT_DATA_API_KEY, BRIGHT_DATA_SERP_ZONE, PORT = "3000",
} = process.env;
const connected = Boolean(CHAT_API_URL && CHAT_MODEL);
const searchConnected = Boolean(BRIGHT_DATA_API_KEY && BRIGHT_DATA_SERP_ZONE);
const files = new Map([
  ["/", ["index.html", "text/html"]],
  ["/index.html", ["index.html", "text/html"]],
  ["/styles.css", ["styles.css", "text/css"]],
  ["/app.js", ["app.js", "text/javascript"]],
  ["/.env.example", [".env.example", "text/plain"]],
]);

function json(response, status, value) {
  response.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  response.end(JSON.stringify(value));
}

async function chat(request, response) {
  if (!connected) return json(response, 503, { error: "API is not configured." });

  let body = "";
  request.setEncoding("utf8");
  for await (const chunk of request) {
    body += chunk;
    if (Buffer.byteLength(body) > 512_000) {
      json(response, 413, { error: "Conversation is too large." });
      return;
    }
  }

  let input;
  try {
    input = JSON.parse(body);
  } catch {
    return json(response, 400, { error: "Invalid JSON." });
  }

  const { messages } = input ?? {};
  if (!Array.isArray(messages) || messages.at(-1)?.role !== "user" ||
      !messages.every((message) => message &&
        ["user", "assistant"].includes(message.role) &&
        typeof message.content === "string" && message.content.trim())) {
    return json(response, 400, { error: "Invalid messages." });
  }

  const headers = { "Content-Type": "application/json" };
  if (CHAT_API_KEY) headers.Authorization = `Bearer ${CHAT_API_KEY}`;
  const upstream = await fetch(CHAT_API_URL, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: CHAT_MODEL,
      messages: [
        { role: "system", content: "Answer directly and concisely. Give a short paragraph by default, and add detail when the user asks or the answer needs it." },
        ...messages.map(({ role, content }) => ({ role, content })),
      ],
    }),
    signal: AbortSignal.timeout(35_000),
  });
  if (!upstream.ok) {
    await upstream.body?.cancel();
    return json(response, 502, { error: "The chat provider returned an error." });
  }
  const data = await upstream.json();
  const text = data.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) {
    return json(response, 502, { error: "The chat provider returned an empty reply." });
  }
  json(response, 200, { text });
}

async function search(request, response) {
  if (!searchConnected) return json(response, 503, { error: "Search is not configured." });
  if (request.headers["content-type"]?.split(";")[0] !== "application/json") {
    return json(response, 415, { error: "Send a JSON request." });
  }

  let body = "";
  request.setEncoding("utf8");
  for await (const chunk of request) {
    body += chunk;
    if (Buffer.byteLength(body) > 4096) {
      return json(response, 413, { error: "Search request is too large." });
    }
  }

  let input;
  try {
    input = JSON.parse(body);
  } catch {
    return json(response, 400, { error: "Invalid JSON." });
  }
  const query = typeof input?.query === "string" ? input.query.trim() : "";
  if (!query || query.length > 250) {
    return json(response, 400, { error: "Enter a search query of 1 to 250 characters." });
  }

  const url = new URL("https://www.google.com/search");
  url.searchParams.set("q", query);
  url.searchParams.set("brd_json", "1");
  const upstream = await fetch("https://api.brightdata.com/request", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${BRIGHT_DATA_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ zone: BRIGHT_DATA_SERP_ZONE, url: url.href, format: "raw" }),
    signal: AbortSignal.timeout(20000),
  });
  if (!upstream.ok) {
    await upstream.body?.cancel();
    return json(response, 502, { error: "The search provider returned an error." });
  }

  const data = await upstream.json();
  const organic = Array.isArray(data.organic) ? data.organic : [];
  const results = organic.map((item) => {
    if (typeof item?.title !== "string" || typeof item.link !== "string") return null;
    const link = URL.canParse(item.link) ? new URL(item.link) : null;
    if (!link || !["http:", "https:"].includes(link.protocol)) return null;
    return {
      title: item.title,
      url: link.href,
      snippet: typeof item.description === "string" ? item.description : "",
    };
  }).filter(Boolean).slice(0, 5);
  json(response, 200, { results });
}

createServer(async (request, response) => {
  try {
    if (request.method === "GET" && request.url === "/api/status") {
      return json(response, 200, { connected, search: searchConnected });
    }
    if (request.method === "POST" && request.url === "/api/chat") {
      return await chat(request, response);
    }
    if (request.method === "POST" && request.url === "/api/search") {
      return await search(request, response);
    }
    const file = request.method === "GET" && files.get(request.url.split("?")[0]);
    if (!file) return json(response, 404, { error: "Not found." });
    const [path, type] = file;
    const contents = await readFile(new URL(path, import.meta.url));
    response.writeHead(200, { "Content-Type": `${type}; charset=utf-8` });
    response.end(contents);
  } catch {
    if (!response.headersSent) json(response, 502, { error: "Could not load a reply." });
    else response.end();
  }
}).listen(Number(PORT), "127.0.0.1", () => {
  console.log(`ClarityLens is running at http://127.0.0.1:${PORT}`);
});
