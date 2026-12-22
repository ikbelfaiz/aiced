from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase

from openpyxl import Workbook
from .case_review import COMMON, DATES, PRIORITIES, REMINDERS, SHEETS, review


class RegisterReviewTests(TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name) / "synthetic.xlsx"
        self.book = Workbook()
        self.book.remove(self.book.active)
        for title in SHEETS:
            sheet = self.book.create_sheet(title)
            index = int(title != SHEETS[0])
            for col, label in enumerate((*COMMON, DATES[index], REMINDERS[index], PRIORITIES[index]), 1):
                sheet.cell(12, col, label)
            sheet.append(["TEST-1", "12/12/2026", "000123", "Nouveau", "Direction", None, None, "Faible"])

    def check(self):
        self.book.save(self.path)
        return review(self.path, date(2026,12,22))

    def test_three_tabs_text_identifiers_and_unused_formulas(self):
        self.book[SHEETS[0]].append(["=ROW()"])
        result = self.check()
        for tab in result.values():
            self.assertEqual(tab, {"lignes":1,"à_revoir":0,"anomalies":{}})
        self.assertNotIn("000123", str(result))

    def test_duplicate_invalid_dates_and_numeric_account(self):
        tab = self.book[SHEETS[1]]
        tab.append(["TEST-1","31/02/2026",123,"Nouveau","Direction",None,None,"Faible"])
        tab.append(["=ROW()",date(2026,12,12),None,"Réalisée","Direction",None,None,"Faible"])
        result = self.check()[SHEETS[1]]
        self.assertEqual(result["à_revoir"],3)
        self.assertIn("Référence répétée",result["anomalies"][13])
        self.assertIn("Compte à conserver en texte",result["anomalies"][14])
        self.assertIn("Date absente ou invalide",result["anomalies"][14])
        self.assertIn("Clôture et date incohérentes",result["anomalies"][15])
        self.assertIn("Référence stable requise",result["anomalies"][15])
        self.assertNotIn("TEST-1", str(result))

    def test_staging_replay_conflict_and_omission(self):
        from .case_batches import stage
        ledger = self.path.with_suffix(".sqlite3")
        day = date(2026,12,22)
        self.book.save(self.path)
        initial = stage(self.path, day, ledger)
        self.assertEqual(initial["bilan"], {"nouvelle":3})
        self.assertTrue(stage(self.path, day, ledger)["rejeu"])
        sheet = self.book[SHEETS[0]]
        sheet["C13"] = "000124"
        self.book[SHEETS[2]].delete_rows(13)
        self.book.save(self.path)
        changed = stage(self.path, day, ledger)
        self.assertEqual(changed["bilan"], {"inchangée":1,"conflit":1})
        self.assertEqual(changed["registres"][SHEETS[0]]["à_revoir"],1)
        self.book[SHEETS[2]].append(["TEST-1","12/12/2026","000123","Nouveau","Direction",None,None,"Faible"])
        sheet["C13"] = 123
        self.book.save(self.path)
        self.assertEqual(stage(self.path, day, ledger)["bilan"], {"inchangée":2,"invalide":1})
        self.assertNotIn(b"TEST-1",ledger.read_bytes())

    def test_rehearsal_rollback_replay_and_omission(self):
        from contextlib import closing
        import sqlite3
        from .case_batches import stage
        from .case_publication import rehearse
        ledger = self.path.with_suffix(".sqlite3")

        def prepare():
            self.book.save(self.path)
            return stage(self.path, date(2026, 12, 22), ledger)["lot"]

        batch = prepare()
        self.assertEqual(rehearse(self.path, ledger, batch)["ajouts"], 3)
        self.assertTrue(rehearse(self.path, ledger, batch)["rejeu"])
        self.book[SHEETS[2]].delete_rows(13)
        smaller = prepare()
        with self.assertRaises(ValueError):
            rehearse(self.path, ledger, batch)
        self.assertEqual(rehearse(self.path, ledger, smaller)["inchangées"], 2)
        for sheet in SHEETS[:2]:
            self.book[sheet]["A13"] = "TEST-2"
        fresh = prepare()
        with closing(sqlite3.connect(ledger)) as db:
            db.execute("""CREATE TRIGGER fail_second BEFORE INSERT ON simulated
                WHEN (SELECT count(*) FROM simulated) = 4
                BEGIN SELECT RAISE(ABORT, 'test'); END""")
            with self.assertRaises(sqlite3.IntegrityError):
                rehearse(self.path, ledger, fresh)
            self.assertEqual(db.execute("SELECT count(*) FROM simulated").fetchone(), (3,))
            self.assertEqual(db.execute("SELECT count(*) FROM receipts").fetchone(), (2,))
            db.execute("DELETE FROM entries WHERE batch=?", (fresh,))
            db.commit()
            with self.assertRaises(ValueError):
                rehearse(self.path, ledger, fresh)
        self.book[SHEETS[0]]["A13"] = "TEST-1"
        self.book[SHEETS[0]]["C13"] = "000444"
        with self.assertRaises(ValueError):
            rehearse(self.path, ledger, prepare())

    def test_missing_sheet_or_duplicate_header(self):
        self.book[SHEETS[0]].cell(12,9,"Statut")
        with self.assertRaises(ValueError):
            self.check()
        self.book.remove(self.book[SHEETS[0]])
        with self.assertRaises(ValueError):
            self.check()
