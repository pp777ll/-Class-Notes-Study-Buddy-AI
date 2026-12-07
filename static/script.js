
let selectedNoteId = null;
let selectedAction = null;
let chatMessages = [];

const $ = (id) => document.getElementById(id);

const status = (message, error = false) => {
  $("uploadStatus").textContent = message;
  $("uploadStatus").classList.toggle("error", error);
};

// Safely convert AI Markdown into formatted HTML
function formatMarkdown(text) {
  if (!window.marked || !window.DOMPurify) {
    const fallback = document.createElement("div");
    fallback.textContent = text;
    return fallback.innerHTML.replace(/\n/g, "<br>");
  }

  const html = marked.parse(text, {
    gfm: true,
    breaks: true
  });

  return DOMPurify.sanitize(html);
}

// Display formatted AI response
function createAIMessage(text) {
  const message = document.createElement("div");
  message.className = "chat-message ai-message";

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = "✦";

  const body = document.createElement("div");
  body.className = "message-body";

  const heading = document.createElement("div");
  heading.className = "message-heading";
  heading.textContent = "Study Buddy AI";

  const content = document.createElement("div");
  content.className = "markdown-content";
  content.innerHTML = formatMarkdown(text);

  const copyButton = document.createElement("button");
  copyButton.className = "copy-answer";
  copyButton.textContent = "Copy answer";
  copyButton.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(text);
      copyButton.textContent = "Copied!";
      setTimeout(() => {
        copyButton.textContent = "Copy answer";
      }, 1500);
    } catch {
      copyButton.textContent = "Copy unavailable";
    }
  });

  body.append(heading, content, copyButton);
  message.append(avatar, body);

  return message;
}

// Display user's question
function createUserMessage(text) {
  const message = document.createElement("div");
  message.className = "chat-message user-message";

  const bubble = document.createElement("div");
  bubble.className = "user-bubble";
  bubble.textContent = text;

  message.appendChild(bubble);
  return message;
}

function renderChat() {
  const area = $("result");
  area.replaceChildren();

  chatMessages.forEach(message => {
    if (message.role === "user") {
      area.appendChild(createUserMessage(message.content));
    } else {
      area.appendChild(createAIMessage(message.content));
    }
  });

  area.scrollTop = area.scrollHeight;
}

function renderNotes(notes) {
  $("noteList").innerHTML = "";

  notes.forEach(note => {
    const button = document.createElement("button");
    button.className = "note-link";
    button.dataset.noteId = note.id;
    button.innerHTML = "▤ <span></span>";
    button.querySelector("span").textContent = note.filename;

    button.addEventListener("click", () => {
      selectNote(note.id, note.filename);
    });

    $("noteList").appendChild(button);
  });
}

async function selectNote(id, filename) {
  selectedNoteId = id;
  chatMessages = [];

  $("selectedNote").textContent = "Selected PDF: " + filename;

  document.querySelectorAll(".note-link").forEach(el => {
    el.classList.toggle("active", el.dataset.noteId == id);
  });

  $("result").innerHTML = `
    <div class="empty-state">
      <div class="empty-symbol">✦</div>
      <b>Your notes are ready!</b>
      <p>Choose a study tool or ask a question.</p>
    </div>
  `;

  try {
    const response = await fetch(`/api/notes/${id}`);
    const responseText = await response.text();

let data;

try {
    data = JSON.parse(responseText);
} catch (error) {
    console.error("Server returned HTML instead of JSON:", responseText);
    throw new Error("Server error. Check your Render logs and API route.");
}

    renderHistory(data.materials || []);
  } catch {
    console.error("Could not load saved materials.");
  }
}

function renderHistory(items) {
  const area = $("historyList");

  if (!items.length) {
    area.innerHTML =
      '<p class="muted">No saved materials for this PDF yet.</p>';
    return;
  }

  area.innerHTML = "";

  items.forEach(item => {
    const div = document.createElement("div");
    div.className = "history-item";

    const title = document.createElement("b");
    title.textContent = item.title;

    const kind = document.createElement("span");
    kind.textContent = item.kind + " · " + item.created_at;

    div.append(title, kind);
    area.appendChild(div);
  });
}

// PDF selection
$("pdfFile").addEventListener("change", e => {
  const file = e.target.files[0];

  $("pdfFile").previousElementSibling.innerHTML =
    file ? "✓ " + file.name : '<span>＋</span> Choose PDF';
});

// PDF upload
$("uploadForm").addEventListener("submit", async e => {
  e.preventDefault();

  const file = $("pdfFile").files[0];

  if (!file) {
    return status("Please choose a PDF file.", true);
  }

  const form = new FormData();
  form.append("file", file);

  status("Uploading and extracting your notes...");

  try {
    const response = await fetch("/api/upload", {
      method: "POST",
      body: form
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Upload failed.");
    }

    status(data.message);
    renderNotes(data.notes);

    await selectNote(data.note_id, data.filename);

  } catch (err) {
    status(err.message, true);
  }
});

// Select a study tool
document.querySelectorAll(".tool-card").forEach(card => {
  card.addEventListener("click", () => {
    selectedAction = card.dataset.action;

    $("studioTitle").textContent =
      card.querySelector(".tool-name").textContent;

    $("chatPrompt").classList.toggle(
      "hidden",
      selectedAction !== "chat"
    );

    chatMessages = [];

    if (selectedAction === "chat") {
      $("questionInput").focus();

      $("result").innerHTML = `
        <div class="empty-state">
          <div class="empty-symbol">✦</div>
          <b>Ask me anything about your notes!</b>
          <p>I'll explain concepts, answer questions and help you prepare for exams.</p>
        </div>
      `;
    } else {
      runAction(selectedAction);
    }
  });
});

// Ask AI
$("askBtn").addEventListener("click", () => runAction("chat"));

$("questionInput").addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    runAction("chat");
  }
});


const responseText = await response.text();

let data;

try {
  data = JSON.parse(responseText);
} catch (error) {
  console.error("API response was not JSON:", responseText);

  throw new Error(
    `Server returned HTML instead of JSON. HTTP Status: ${response.status}. Check Render logs.`
  );
}

if (!response.ok) {
  throw new Error(data.error || `Server error: ${response.status}`);
}

  const prompt = action === "chat"
    ? $("questionInput").value.trim()
    : "";

  if (action === "chat" && !prompt) return;

  // Include previous questions for conversational context
  let apiPrompt = prompt;

  if (action === "chat" && chatMessages.length) {
    const previous = chatMessages.slice(-8).map(message => {
      return `${message.role === "user" ? "Student" : "Assistant"}: ${message.content}`;
    }).join("\n\n");

    apiPrompt = `Previous conversation:\n${previous}\n\nStudent: ${prompt}`;
  }

  if (action === "chat") {
    $("result").appendChild(createUserMessage(prompt));
    $("questionInput").value = "";
  } else {
    $("result").innerHTML = "";
  }

  const loading = document.createElement("div");
  loading.className = "loading chat-loading";
  loading.textContent = "✦ Study Buddy AI is thinking...";

  $("result").appendChild(loading);
  $("result").scrollTop = $("result").scrollHeight;

  $("askBtn").disabled = true;

  try {
    const response = await fetch("/api/study", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        note_id: selectedNoteId,
        action,
        prompt: apiPrompt
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Something went wrong.");
    }

    loading.remove();

    if (action === "chat") {
      chatMessages.push(
        { role: "user", content: prompt },
        { role: "assistant", content: data.result }
      );

      renderChat();

    } else {
      $("result").replaceChildren(
        createAIMessage(data.result)
      );
    }

    renderHistory(data.materials || []);

  } catch (err) {
    loading.remove();

    const error = document.createElement("div");
    error.className = "error-message";
    error.textContent = "⚠ " + err.message;

    $("result").appendChild(error);

    if (action === "chat") {
      // Remove the question from the displayed conversation
      // so the user can retry it.
      $("result").scrollTop = $("result").scrollHeight;
    }

  } finally {
    $("askBtn").disabled = false;
  }
}
