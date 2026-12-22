"""Rehearse synthetic batches in the offline ledger. No CRM writes."""
import argparse
from collections import Counter
from contextlib import closing
from datetime import date
from io import BytesIO
import json
from pathlib import Path
import sqlite3

from .case_batches import snapshot
from .case_review import review


def rehearse(path, ledger, expected):
    batch, raw = snapshot(path)
    if batch != expected or not ledger.is_file():
        raise ValueError("Lot ou registre incorrect.")
    with closing(sqlite3.connect(ledger)) as db, db:
        db.execute("BEGIN IMMEDIATE")
        staged = db.execute("SELECT reviewed, report FROM reviews WHERE batch=?", (batch,)).fetchone()
        if not staged:
            raise ValueError("Lot absent du registre.")
        rows = []
        report = review(BytesIO(raw), date.fromisoformat(staged[0]), rows)
        entries = db.execute("""SELECT register, line, reference, content, decision
            FROM entries WHERE batch=?""", (batch,)).fetchall()
        counts = Counter(row[-1] for row in entries)
        if (not rows or any(tab["à_revoir"] for tab in report.values())
                or sorted(rows) != sorted(row[:4] for row in entries)
                or counts.keys() - {"nouvelle", "inchangée"}
                or dict(counts) != json.loads(staged[1])["bilan"]):
            raise ValueError("Lot incomplet ou à revoir.")
        db.execute("""CREATE TABLE IF NOT EXISTS simulated (
            register TEXT, reference TEXT, content TEXT, batch TEXT,
            PRIMARY KEY(register, reference))""")
        db.execute("""CREATE TABLE IF NOT EXISTS receipts (
            batch TEXT PRIMARY KEY, added INTEGER, unchanged INTEGER)""")
        receipt = db.execute("SELECT added, unchanged FROM receipts WHERE batch=?", (batch,)).fetchone()
        if receipt:
            return {"ajouts": receipt[0], "inchangées": receipt[1], "rejeu": True}
        added = 0
        for register, _, key, content in rows:
            prior = db.execute("SELECT content FROM simulated WHERE register=? AND reference=?",
                               (register, key)).fetchone()
            if prior and prior[0] != content:
                raise ValueError("Conflit de contenu.")
            if not prior:
                db.execute("INSERT INTO simulated VALUES (?,?,?,?)", (register, key, content, batch))
                added += 1
        unchanged = len(rows) - added
        db.execute("INSERT INTO receipts VALUES (?,?,?)", (batch, added, unchanged))
        return {"ajouts": added, "inchangées": unchanged, "rejeu": False}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Simulation locale sur données synthétiques uniquement.")
    parser.add_argument("classeur", type=Path)
    parser.add_argument("--registre-local", type=Path, required=True)
    parser.add_argument("--lot", required=True)
    args = parser.parse_args()
    print(json.dumps(rehearse(args.classeur, args.registre_local, args.lot), ensure_ascii=False))
