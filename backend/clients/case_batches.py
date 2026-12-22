"""Synthetic-only offline review ledger. No application settings or CRM connections."""
from collections import Counter
from contextlib import closing
from hashlib import sha256
from io import BytesIO
import json
import sqlite3


def fingerprint(value):
    return sha256(json.dumps(value, ensure_ascii=False, default=str).encode()).hexdigest()


def snapshot(path):
    with path.open("rb") as source:
        raw = source.read(32 * 1024 * 1024 + 1)
    if len(raw) > 32 * 1024 * 1024:
        raise ValueError("Classeur trop volumineux.")
    return sha256(raw).hexdigest(), raw


def stage(path, day, ledger):
    from .case_review import review

    batch, raw = snapshot(path)
    rows = []
    report = review(BytesIO(raw), day, rows)
    with closing(sqlite3.connect(ledger)) as db, db:
        db.execute("BEGIN IMMEDIATE")
        db.execute("""CREATE TABLE IF NOT EXISTS reviews (
            batch TEXT PRIMARY KEY, reviewed TEXT NOT NULL, report TEXT NOT NULL)""")
        db.execute("""CREATE TABLE IF NOT EXISTS entries (
            batch TEXT, register TEXT, line INTEGER, reference TEXT, content TEXT,
            decision TEXT, PRIMARY KEY(batch,register,line))""")
        db.execute("CREATE INDEX IF NOT EXISTS lookup ON entries(register,reference,decision)")
        found = db.execute("SELECT report FROM reviews WHERE batch=?", (batch,)).fetchone()
        if found:
            return json.loads(found[0]) | {"rejeu": True}

        counts = Counter()
        for register, line, reference, content in rows:
            issues = report[register]["anomalies"]
            if line in issues:
                decision = "invalide"
            else:
                prior = db.execute("""SELECT content FROM entries
                    WHERE register=? AND reference=? AND decision='nouvelle'""",
                    (register, reference)).fetchone()
                if not prior:
                    decision = "nouvelle"
                elif prior[0] == content:
                    decision = "inchangée"
                else:
                    decision = "conflit"
                    issues[line] = ["Référence connue avec contenu différent"]
                    report[register]["à_revoir"] += 1
            counts[decision] += 1
            db.execute("INSERT INTO entries VALUES (?,?,?,?,?,?)",
                       (batch,register,line,reference,content,decision))
        result = {"lot":batch, "date":day.isoformat(), "rejeu":False,
                  "bilan":dict(counts), "registres":report}
        encoded = json.dumps(result, ensure_ascii=False)
        db.execute("INSERT INTO reviews VALUES (?,?,?)", (batch,day.isoformat(),encoded))
        return json.loads(encoded)
