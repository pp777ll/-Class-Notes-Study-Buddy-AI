# Class Notes & Study Buddy AI

A beginner-friendly Flask web app for uploading class-note PDFs and generating AI summaries, question answers, practice quizzes, and flashcards.

## Features
- Upload text-based PDF notes (maximum 15 MB)
- Extract PDF text with PyPDF
- Generate summaries, note-grounded answers, MCQ quizzes, and flashcards with Gemini
- Save uploaded notes and generated materials in SQLite
- Responsive HTML/CSS/JavaScript dashboard

## Requirements
- Python 3.10 or newer
- Internet connection for Gemini API calls
- A Gemini API key

## Setup in VS Code (Windows PowerShell)

Open this project folder in VS Code. In the terminal, run:

```powershell
py -m venv .venv
.venv\Scripts\Activate.ps1
```

If PowerShell blocks activation, run this once in that terminal:
```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.venv\Scripts\Activate.ps1
```

Install packages:
```powershell
python -m pip install --upgrade pip
pip install -r requirements.txt
```

Create your environment file:
```powershell
Copy-Item .env.example .env
```

Open `.env` and replace `paste_your_api_key_here` with your Gemini API key. Keep the key private. Do not upload `.env` to GitHub.

Start the app:
```powershell
python app.py
```

Open the local address shown in the terminal, normally:
http://127.0.0.1:5000

## How to use
1. Choose a text-based PDF and upload it.
2. Select Smart summary, Ask your notes, Practice quiz, or Flashcards.
3. For Ask your notes, type a question and press Ask AI.
4. Previously generated materials are saved in the Recent Activity panel and SQLite database.

## Notes and limitations
- This MVP extracts selectable text. Scanned/image-only PDFs need OCR, which is not included yet.
- AI output can make mistakes. Check important answers against your original notes.
- Answers are instructed to use only the uploaded notes. If the notes do not contain an answer, the assistant should say so.
- The first version stores notes and generated materials locally. It is not a public multi-user deployment.
- Uploaded PDFs are stored in `uploads/`; SQLite records are stored in `database/study_buddy.db`.
- The app truncates extracted text at 80,000 characters to keep requests manageable.

## Troubleshooting
- **Missing API key:** check `.env` and restart `python app.py`.
- **Gemini API error:** verify the key, model availability, internet connection, and API quota.
- **No text found:** the PDF may be scanned or image-only. Use a text-based/exported PDF.
- **Port already in use:** stop the other Flask process or change the port in `app.py`.

## Project structure
```text
Class_Notes_Study_Buddy/
├── app.py
├── ai_service.py
├── database.py
├── requirements.txt
├── .env.example
├── templates/
│   └── index.html
├── static/
│   ├── style.css
│   └── script.js
├── uploads/
└── database/
```
