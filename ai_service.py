
import os
import time
import requests

MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
API_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

MAX_RETRIES = 3


def generate_study_content(action, notes_text, question=""):
    api_key = os.getenv("GEMINI_API_KEY", "").strip()

    if not api_key or api_key == "paste_your_api_key_here":
        raise RuntimeError(
            "Gemini API key is missing. Add GEMINI_API_KEY to your environment variables."
        )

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

    if action not in instructions:
        raise RuntimeError("Invalid study action.")

    prompt = f"""You are a careful study assistant.
{instructions[action]}
{"Student question: " + question if action == "chat" else ""}
Use the source material below. Do not invent information.

--- CLASS NOTES ---
{notes_text}
--- END CLASS NOTES ---"""

    payload = {
        "contents": [
            {"parts": [{"text": prompt}]}
        ],
        "generationConfig": {
            "temperature": 0.3,
            "maxOutputTokens": 3000
        }
    }

    for attempt in range(MAX_RETRIES):
        try:
            response = requests.post(
                API_URL.format(model=MODEL),
                params={"key": api_key},
                json=payload,
                timeout=90
            )

            if response.ok:
                data = response.json()

                try:
                    result = "".join(
                        part.get("text", "")
                        for part in data["candidates"][0]["content"]["parts"]
                    ).strip()

                    if result:
                        return result

                    raise RuntimeError("The AI returned an empty response.")

                except (KeyError, IndexError, TypeError):
                    raise RuntimeError(
                        "The AI returned an unexpected response. Please try again."
                    )

            # Retry temporary server or rate-limit errors.
            if response.status_code in (429, 500, 502, 503, 504):
                if attempt < MAX_RETRIES - 1:
                    retry_after = response.headers.get("Retry-After")

                    try:
                        wait_time = min(float(retry_after), 30) if retry_after else 2 ** (attempt + 1)
                    except ValueError:
                        wait_time = 2 ** (attempt + 1)

                    time.sleep(wait_time)
                    continue

            try:
                detail = response.json().get("error", {}).get(
                    "message", response.text
                )
            except (ValueError, AttributeError):
                detail = response.text

            raise RuntimeError(
                f"Gemini API error ({response.status_code}): {detail}"
            )

        except requests.exceptions.Timeout:
            if attempt < MAX_RETRIES - 1:
                time.sleep(2 ** (attempt + 1))
                continue
            raise RuntimeError(
                "Gemini request timed out after 3 attempts. Please try again."
            )

        except requests.exceptions.RequestException as exc:
            if attempt < MAX_RETRIES - 1:
                time.sleep(2 ** (attempt + 1))
                continue
            raise RuntimeError(f"Network error while contacting Gemini: {exc}")

    raise RuntimeError(
        "Gemini is currently busy. Please wait a little and try again."
    )
