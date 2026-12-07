import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "database" / "study_buddy.db"

def connect():
    DB_PATH.parent.mkdir(exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    with connect() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS notes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                filename TEXT NOT NULL,
                stored_filename TEXT NOT NULL,
                extracted_text TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS materials (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                note_id INTEGER NOT NULL,
                kind TEXT NOT NULL,
                title TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(note_id) REFERENCES notes(id)
            )
        """)

def save_note(filename, stored_filename, extracted_text):
    with connect() as conn:
        cur = conn.execute(
            "INSERT INTO notes(filename, stored_filename, extracted_text) VALUES (?, ?, ?)",
            (filename, stored_filename, extracted_text)
        )
        return cur.lastrowid

def get_notes():
    with connect() as conn:
        rows = conn.execute(
            "SELECT id, filename, created_at FROM notes ORDER BY id DESC"
        ).fetchall()
        return [dict(row) for row in rows]

def get_note(note_id):
    with connect() as conn:
        row = conn.execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()
        return dict(row) if row else None

def save_material(note_id, kind, title, content):
    with connect() as conn:
        conn.execute(
            "INSERT INTO materials(note_id, kind, title, content) VALUES (?, ?, ?, ?)",
            (note_id, kind, title, content)
        )

def get_materials(note_id):
    with connect() as conn:
        rows = conn.execute(
            "SELECT id, kind, title, content, created_at FROM materials WHERE note_id = ? ORDER BY id DESC",
            (note_id,)
        ).fetchall()
        return [dict(row) for row in rows]
