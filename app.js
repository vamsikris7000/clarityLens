const thread = document.querySelector("#thread");
const welcome = document.querySelector("#welcome");
const composer = document.querySelector("#compose");
const prompt = document.querySelector("#prompt");
const reset = document.querySelector("#reset");
const apiStatus = document.querySelector("#api-status");
const guide = document.querySelector("#api-guide");
document.querySelector("#open-guide").addEventListener("click", () => guide.showModal());
const hint = document.querySelector("#hint");
const chatLens = document.querySelector("#chat-lens");
const views = document.querySelector("#views");
const viewNote = document.querySelector("#view-note");
const sideContent = document.querySelector("#side-content");
const conversation = [];

const viewDescriptions = {
  inline: "Search from an individual reply",
  corner: "One lens for the whole chat",
  side: "Explore follow-ups alongside the chat",
};
for (const button of views.querySelectorAll("button")) {
  button.addEventListener("click", () => {
    const view = button.dataset.view;
    document.body.dataset.layout = view;
    viewNote.textContent = viewDescriptions[view];
    for (const option of views.querySelectorAll("button")) {
      option.setAttribute("aria-pressed", String(option === button));
    }
  });
}
let live = false;
let searchConnected = false;
let servicesReady = Promise.resolve();

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

function addIcon(node, name) {
  node.append(document.querySelector(`#${name}-icon`).content.cloneNode(true));
}

document.querySelectorAll("[data-icon]").forEach((node) => addIcon(node, node.dataset.icon));

const pancakeQuestion = "How do I make blueberry pancakes?";
const pancakeReply = "Mix your pancake batter, then gently fold in the blueberries. Spoon the batter onto a lightly greased griddle over medium heat. When bubbles form on top and the edges look set, flip the pancakes and cook until golden.";
function demoReply(messages) {
  const text = messages.at(-1).content;
  if (/blueberr(?:y|ies).*pancakes?/i.test(text)) return pancakeReply;
  if (/coffee|pour.over/i.test(text)) {
    return "Sour pour-over often comes from under-extraction. Try grinding a little finer while keeping the rest of your recipe the same.";
  }
  if (/plant|seedling/i.test(text)) {
    return "Plants bend toward light because the shaded side of the stem grows faster. This is called phototropism.";
  }
  return "Connect a chat API to answer this question. You can still use the lens to search for it.";
}

async function reply(messages) {
  await servicesReady;
  if (!live) return demoReply(messages);
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages }),
    signal: AbortSignal.timeout(45000),
  });
  if (!response.ok) throw new Error("Could not get a reply. Try sending again.");
  const { text } = await response.json();
  return text;
}

function showMessage(container, role, text) {
  const message = element("article", `message ${role}`);
  const label = role === "assistant" ? "ClarityLens" : "You";
  const body = element("p", "", text);
  if (role === "assistant" && text === pancakeReply) {
    const phrase = "fold in the blueberries";
    const [before, after] = text.split(phrase);
    body.replaceChildren(before, element("strong", "", phrase), after);
  }
  message.append(element("h2", role === "user" ? "sr-only" : "", label), body);
  container.append(message);
  return message;
}

function externalLink(text, url) {
  const link = element("a", "", text);
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

let panelCount = 0;
function renderLens(host, topic) {
  const query = topic.replace(/\s+/g, " ").slice(0, 250).trim();
  const button = element("button", "lens-button");
  button.type = "button";
  button.title = "Search with Google";
  button.setAttribute("aria-label", button.title);
  button.setAttribute("aria-expanded", "false");
  addIcon(button, "lens");

  const panel = element("div", "lens-panel");
  panel.id = `lens-${++panelCount}`;
  button.setAttribute("aria-controls", panel.id);
  panel.hidden = true;

  const label = element("label", "", "Google Search");
  const input = element("input", "");
  input.type = "search";
  input.id = `${panel.id}-query`;
  input.maxLength = 250;
  input.value = query;
  input.required = true;
  label.htmlFor = input.id;

  const form = element("form", "");
  const search = element("button", "search-submit", "Search");
  search.type = "submit";
  search.disabled = !searchConnected;
  form.append(input, search);
  const results = element("div", "search-results");
  const setupMessage = "The search API is not set up yet. Use the API Setup Guide to connect it.";
  const status = element("p", "status", searchConnected ? "" : setupMessage);
  status.setAttribute("role", "status");
  panel.append(label, form, status, results);
  host.replaceChildren(button, panel);

  let lastQuery;
  async function searchInline(query) {
    if (!searchConnected || !query || search.disabled || lastQuery === query) return;
    search.disabled = true;
    results.replaceChildren();
    status.textContent = "Searching Google…";
    try {
      const response = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
        signal: AbortSignal.timeout(25000),
      });
      if (!response.ok) throw new Error("Search failed.");
      const { results: matches } = await response.json();
      if (matches.length) {
        const list = element("ul", "result-list");
        for (const { title, url, snippet } of matches) {
          const item = element("li", "");
          item.append(externalLink(title, url));
          if (snippet) item.append(element("p", "snippet", snippet));
          list.append(item);
        }
        results.append(list);
      }
      status.textContent = matches.length ? "" : "No results found.";
      lastQuery = query;
    } catch {
      status.textContent = "Google results could not load. Try searching again.";
    } finally {
      search.disabled = false;
    }
  }

  button.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    button.setAttribute("aria-expanded", String(!panel.hidden));
    if (panel.hidden) return;
    input.focus();
    searchInline(input.value.trim());
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    searchInline(input.value.trim());
  });
}

const demoFollowUps = {
  pancakes: [
    ["Why fold the blueberries in gently?", "Gentle folding keeps the berries from bursting and avoids overmixing the batter, which can make pancakes tough."],
    ["Can I use frozen blueberries?", "Yes. Fold them in straight from the freezer and cook the pancakes as soon as the batter is ready."],
    ["How can I tell when to flip?", "Look for bubbles that stay open and edges that are beginning to set. Then flip once."],
  ],
  coffee: [
    ["What is under-extraction?", "Under-extraction happens when the water pulls too little flavor from the grounds. The cup can taste sharp, sour, or thin."],
    ["How fine should I grind?", "Start one small step finer than your current setting. Keep the water and timing consistent so you can compare the taste."],
  ],
  plants: [
    ["What is phototropism?", "Phototropism is growth in response to light. Shoots often bend toward a light source as the shaded side grows faster."],
    ["Should I rotate my plant?", "Rotate the pot by a quarter turn periodically if you want more even growth. Give it enough light for its species."],
  ],
};

function renderSideQuestions(topic) {
  let suggestions;
  if (/blueberr(?:y|ies).*pancakes?/i.test(topic)) suggestions = demoFollowUps.pancakes;
  else if (/coffee|pour.over/i.test(topic)) suggestions = demoFollowUps.coffee;
  else if (/plant|seedling/i.test(topic)) suggestions = demoFollowUps.plants;
  else if (live) suggestions = [
    ["Can you give me a concrete example?"],
    ["What’s the most important detail to know?"],
    ["What’s a common mistake to avoid?"],
  ];
  else {
    sideContent.replaceChildren(element("p", "status", "Try a demo prompt to see suggested follow-ups."));
    return;
  }

  const context = [...conversation];
  const list = element("div", "question-list");
  const answer = element("section", "side-answer");
  answer.hidden = true;
  answer.setAttribute("aria-live", "polite");
  let requestNumber = 0;
  for (const [question, sample] of suggestions) {
    const button = element("button", "side-question", question);
    button.type = "button";
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", async () => {
      const request = ++requestNumber;
      for (const option of list.children) {
        option.setAttribute("aria-pressed", String(option === button));
      }
      answer.hidden = false;
      answer.replaceChildren(element("h3", "", question), element("p", "", "Getting a reply…"));
      try {
        const text = live ? await reply([...context, { role: "user", content: question }]) : sample;
        if (request === requestNumber) {
          answer.replaceChildren(element("h3", "", question), element("p", "", text));
        }
      } catch {
        if (request === requestNumber) {
          answer.replaceChildren(element("p", "status", "Could not load this answer. Try again."));
        }
      }
    });
    list.append(button);
  }
  sideContent.replaceChildren(list, answer);
}

let pending = 0;
async function sendMessage(input, send, container, history) {
  const content = input.value.trim();
  if (!content || send.disabled) return;
  const question = { role: "user", content };
  const messages = [...history, question];
  welcome.hidden = true;
  reset.hidden = false;
  reset.disabled = true;
  pending++;
  send.disabled = true;
  input.value = "";
  const userMessage = showMessage(container, "user", content);
  const status = element("p", "status", "Getting a reply…");
  status.setAttribute("role", "status");
  container.append(status);
  status.scrollIntoView({ block: "nearest" });
  try {
    const text = await reply(messages);
    history.push(question, { role: "assistant", content: text });
    status.remove();
    const message = showMessage(container, "assistant", text);
    const replyLens = element("div", "reply-lens");
    message.append(replyLens);
    renderLens(replyLens, content);
    renderLens(chatLens, content);
    renderSideQuestions(content);
    message.scrollIntoView({ block: "nearest" });
  } catch (error) {
    userMessage.remove();
    status.remove();
    hint.textContent = "Could not get a reply. Try sending again.";
    hint.setAttribute("role", "status");
    hint.classList.add("error", "status");
    if (!input.value) input.value = content;
  } finally {
    send.disabled = false;
    reset.disabled = --pending > 0;
  }
}

composer.addEventListener("submit", (event) => {
  event.preventDefault();
  hint.textContent = "";
  hint.classList.remove("error");
  sendMessage(prompt, composer.querySelector("button"), thread, conversation);
});
prompt.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    composer.requestSubmit();
  }
});
welcome.querySelectorAll(".examples button").forEach((button) => {
  button.addEventListener("click", () => {
    prompt.value = button.hasAttribute("data-pancake-demo") ? pancakeQuestion : button.textContent;
    composer.requestSubmit();
  });
});
reset.addEventListener("click", () => {
  conversation.length = 0;
  chatLens.replaceChildren();
  sideContent.replaceChildren(element("p", "status", "Suggested follow-ups will appear after the first reply."));
  thread.replaceChildren(welcome);
  welcome.hidden = false;
  reset.hidden = true;
  prompt.value = "";
  hint.textContent = "";
  hint.classList.remove("error");
  prompt.focus();
});

if (location.protocol !== "file:") {
  servicesReady = fetch("/api/status", { signal: AbortSignal.timeout(3000) })
    .then((response) => response.json()).then(({ connected, search }) => {
    searchConnected = search === true;
    live = connected === true;
    apiStatus.hidden = live && searchConnected;
    if (live !== searchConnected) {
      const service = live ? "search" : "chat";
      apiStatus.textContent = `Your ${service} API is not set up yet. Use the API Setup Guide to connect it.`;
    }
  }).catch(() => {});
}
