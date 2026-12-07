import os
import requests

MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
API_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

def generate_study_content(action, notes_text, question=""):
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key or api_key == "paste_your_api_key_here":
        raise RuntimeError("Gemini API key is missing. Add GEMINI_API_KEY to your .env file.")

    instructions = {
        "summary": (
            "Create clear, well-organized study notes from the supplied material. "
            "Use headings, concise bullet points, key terms and a short recap. "
            "Do not add facts that are not supported by the notes."
        ),
        "chat": (
            "Answer the student's question using only the supplied class notes. "
            "If the notes do not contain the answer, say so clearly. Explain simply "
            "and mention the relevant topic where possible."
        ),
        "quiz": (
            "Create 8 multiple-choice questions based only on the supplied notes. "
            "Give four options (A-D), then provide an answer key with a brief explanation. "
            "Make questions useful for exam revision."
        ),
        "flashcards": (
            "Create 10 useful flashcards based only on the supplied notes. "
            "Format each as **Q:** question on one line and **A:** answer on the next. "
            "Keep answers concise."
        )
    }
    prompt = f"""You are a careful study assistant.
{instructions[action]}
{"Student question: " + question if action == "chat" else ""}
Use the source material below. Do not invent information.

--- CLASS NOTES ---
{notes_text}
--- END CLASS NOTES ---"""

    response = requests.post(
        API_URL.format(model=MODEL),
        params={"key": api_key},
        json={"contents": [{"parts": [{"text": prompt}]}],
              "generationConfig": {"temperature": 0.3, "maxOutputTokens": 3000}},
        timeout=90
    )
    if not response.ok:
        try:
            detail = response.json().get("error", {}).get("message", response.text)
        except Exception:
            detail = response.text
        raise RuntimeError(f"Gemini API error ({response.status_code}): {detail}")
    data = response.json()
    try:
        return "".join(part.get("text", "") for part in data["candidates"][0]["content"]["parts"]).strip()
    except (KeyError, IndexError, TypeError):
        raise RuntimeError("The AI returned an empty or unexpected response. Please try again.")
