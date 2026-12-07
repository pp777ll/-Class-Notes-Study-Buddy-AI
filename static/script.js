let selectedNoteId = null;
let selectedAction = null;

const $ = (id) => document.getElementById(id);
const status = (message, error=false) => {
  $("uploadStatus").textContent = message;
  $("uploadStatus").classList.toggle("error", error);
};

function renderNotes(notes) {
  $("noteList").innerHTML = "";
  notes.forEach(note => {
    const button = document.createElement("button");
    button.className = "note-link";
    button.dataset.noteId = note.id;
    button.innerHTML = "▤ <span></span>";
    button.querySelector("span").textContent = note.filename;
    button.addEventListener("click", () => selectNote(note.id, note.filename));
    $("noteList").appendChild(button);
  });
}
async function selectNote(id, filename) {
  selectedNoteId = id;
  $("selectedNote").textContent = "Selected PDF: " + filename;
  document.querySelectorAll(".note-link").forEach(el => el.classList.toggle("active", el.dataset.noteId == id));
  const response = await fetch(`/api/notes/${id}`);
  const data = await response.json();
  renderHistory(data.materials || []);
  if (selectedAction) runAction(selectedAction);
}
function renderHistory(items) {
  const area = $("historyList");
  if (!items.length) { area.innerHTML = '<p class="muted">No saved materials for this PDF yet.</p>'; return; }
  area.innerHTML = "";
  items.forEach(item => {
    const div = document.createElement("div");
    div.className = "history-item";
    const title = document.createElement("b"); title.textContent = item.title;
    const kind = document.createElement("span"); kind.textContent = item.kind + " · " + item.created_at;
    div.append(title, kind); area.appendChild(div);
  });
}
$("pdfFile").addEventListener("change", e => {
  const file = e.target.files[0];
  document.querySelector(".file-pick").innerHTML = file ? "✓ " + file.name : "＋ Choose PDF";
});
$("uploadForm").addEventListener("submit", async e => {
  e.preventDefault();
  const file = $("pdfFile").files[0];
  if (!file) return status("Please choose a PDF file.", true);
  const form = new FormData(); form.append("file", file);
  status("Uploading and extracting your notes...");
  try {
    const response = await fetch("/api/upload", {method:"POST", body:form});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Upload failed.");
    status(data.message);
    renderNotes(data.notes);
    await selectNote(data.note_id, data.filename);
  } catch (err) { status(err.message, true); }
});
document.querySelectorAll(".tool-card").forEach(card => {
  card.addEventListener("click", () => {
    selectedAction = card.dataset.action;
    $("studioTitle").textContent = card.querySelector(".tool-name").textContent;
    $("chatPrompt").classList.toggle("hidden", selectedAction !== "chat");
    if (selectedAction === "chat") $("questionInput").focus();
    else runAction(selectedAction);
  });
});
$("askBtn").addEventListener("click", () => runAction("chat"));
$("questionInput").addEventListener("keydown", e => { if(e.key === "Enter") runAction("chat"); });

async function runAction(action) {
  if (!selectedNoteId) {
    $("result").innerHTML = '<div class="empty-state"><div class="empty-symbol">↑</div><b>Upload a PDF first</b><p>Your AI study buddy needs class notes to work from.</p></div>';
    return;
  }
  const prompt = action === "chat" ? $("questionInput").value.trim() : "";
  if (action === "chat" && !prompt) return;
  $("result").innerHTML = '<div class="loading">✦ Your study buddy is preparing this...</div>';
  try {
    const response = await fetch("/api/study", {
      method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({note_id:selectedNoteId, action, prompt})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Something went wrong.");
    const content = document.createElement("div");
    content.className = "result-content";
    content.textContent = data.result;
    $("result").replaceChildren(content);
    renderHistory(data.materials || []);
    if (action === "chat") $("questionInput").value = "";
  } catch (err) {
    const error = document.createElement("div");
    error.className = "result-content";
    error.textContent = "⚠ " + err.message;
    $("result").replaceChildren(error);
  }
}
