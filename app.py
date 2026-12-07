import os
from pathlib import Path
from flask import Flask, render_template, request, jsonify
from werkzeug.utils import secure_filename
from dotenv import load_dotenv
from pypdf import PdfReader
from database import init_db, save_note, get_notes, get_note, save_material, get_materials
from ai_service import generate_study_content

load_dotenv()
BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 15 * 1024 * 1024
app.config["UPLOAD_FOLDER"] = str(UPLOAD_DIR)
ALLOWED_EXTENSIONS = {"pdf"}

init_db()

def allowed_file(filename):
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS

@app.route("/")
def home():
    return render_template("index.html", notes=get_notes())

@app.route("/api/upload", methods=["POST"])
def upload_pdf():
    if "file" not in request.files:
        return jsonify(error="Choose a PDF file first."), 400
    file = request.files["file"]
    if not file.filename:
        return jsonify(error="Choose a PDF file first."), 400
    if not allowed_file(file.filename):
        return jsonify(error="Only PDF files are supported in this MVP."), 400

    safe_name = secure_filename(file.filename)
    stored_name = f"{os.urandom(8).hex()}_{safe_name}"
    path = UPLOAD_DIR / stored_name
    file.save(path)

    try:
        reader = PdfReader(str(path))
        pages = []
        for page in reader.pages:
            pages.append(page.extract_text() or "")
        extracted_text = "\n".join(pages).strip()
        if not extracted_text:
            raise ValueError("No selectable text was found. This may be a scanned or image-only PDF.")
        if len(extracted_text) > 80000:
            extracted_text = extracted_text[:80000]
        note_id = save_note(safe_name, stored_name, extracted_text)
        return jsonify(message="PDF uploaded and text extracted.", note_id=note_id,
                       filename=safe_name, text_preview=extracted_text[:450],
                       notes=get_notes())
    except Exception as exc:
        path.unlink(missing_ok=True)
        return jsonify(error=str(exc)), 400

@app.route("/api/notes")
def notes():
    return jsonify(notes=get_notes())

@app.route("/api/notes/<int:note_id>")
def note_detail(note_id):
    note = get_note(note_id)
    if not note:
        return jsonify(error="Note not found."), 404
    return jsonify(note=note, materials=get_materials(note_id))

@app.route("/api/study", methods=["POST"])
def study():
    data = request.get_json(silent=True) or {}
    note_id = data.get("note_id")
    action = data.get("action")
    prompt = (data.get("prompt") or "").strip()

    note = get_note(note_id) if note_id else None
    if not note:
        return jsonify(error="Upload and select a PDF first."), 400

    if action not in {"summary", "chat", "quiz", "flashcards"}:
        return jsonify(error="Unknown study action."), 400
    if action == "chat" and not prompt:
        return jsonify(error="Type a question first."), 400

    try:
        result = generate_study_content(action, note["extracted_text"], prompt)
        title = {
            "summary": "Summary",
            "chat": "Study Buddy answer",
            "quiz": "Practice quiz",
            "flashcards": "Flashcards"
        }[action]
        save_material(note_id, action, title, result)
        return jsonify(result=result, title=title, materials=get_materials(note_id))
    except Exception as exc:
        return jsonify(error=str(exc)), 500

@app.errorhandler(413)
def too_large(_):
    return jsonify(error="File is too large. Maximum upload size is 15 MB."), 413

if __name__ == "__main__":
    app.run(debug=True)
