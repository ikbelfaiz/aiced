"""Offline, read-only preflight for the three service registers. No CRM writes."""
from collections import defaultdict
from datetime import date, datetime
from pathlib import Path
from zipfile import ZipFile
from openpyxl import load_workbook

SHEETS = ("Gestion réclamations", "Demandes", "Propositions")
COMMON = ("Réf. dossier", "Date de réception", "N° compte", "Statut",
          "Département concerné")
DATES = ("Date de résolution", "Date de réponse / réalisation")
REMINDERS = ("Prochaine relance", "Date de relance")
PRIORITIES = ("Niveau d'urgence", "Priorité")
STATES = (
    {"Nouveau", "En cours", "En attente client", "En attente département", "Résolue", "Non résolue"},
    {"Nouveau", "En cours", "En attente", "Réalisée", "Refusée", "Sans suite"},
)
CLOSED = {"Résolue", "Réalisée", "Refusée", "Sans suite"}


def _date(value):
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    if isinstance(value, str):
        for fmt in ("%d/%m/%Y", "%Y-%m-%d"):
            try:
                return datetime.strptime(value, fmt).date()
            except ValueError:
                continue
    raise ValueError()


def _review_sheet(sheet, day, staged):
    index = int(sheet.title != SHEETS[0])
    fields = (*COMMON, DATES[index], REMINDERS[index], PRIORITIES[index])
    # Some spreadsheet writers supply a stale dimension. Read the actual XML rows.
    sheet.reset_dimensions()
    rows = sheet.iter_rows(min_row=12, max_col=25)
    header = [cell.value for cell in next(rows, ())]
    if any(header.count(key) != 1 for key in fields):
        raise ValueError(f"{sheet.title} — en-têtes absents ou ambigus à la ligne 12.")
    positions = [header.index(key) for key in fields]
    issues = defaultdict(set)
    references = {}
    count = 0
    for line, row in enumerate(rows, 13):
        if line > 50012:
            raise ValueError("Registre trop long pour cette prévisualisation.")
        # Ignore unused template rows populated only by calculated cells.
        if not any(c.value is not None and (c.data_type != "f" or i in positions[1:])
                   for i, c in enumerate(row)):
            continue
        count += 1
        cells = [row[p] for p in positions]
        ref, received, account, state, department, end, reminder, priority = [c.value for c in cells]
        errors = set()
        if any(c.data_type in ("f","e") for c in cells):
            errors.add("Formule ou erreur dans un champ source")
        if not isinstance(ref, str) or not ref.strip() or cells[0].data_type == "f":
            errors.add("Référence stable requise")
        else:
            previous = references.setdefault(ref.strip(), line)
            if previous != line:
                issues[previous].add("Référence répétée")
                errors.add("Référence répétée")
        if account is not None and (not isinstance(account, str) or not account.strip()):
            errors.add("Compte à conserver en texte")
        if state not in STATES[index]:
            errors.add("Statut inconnu")
        if priority not in {"Faible","Moyenne","Élevée","Critique"}:
            errors.add("Priorité inconnue")
        if department not in {"Front office","Back office","Conformité","IT / Informatique","Direction","Autre"}:
            errors.add("Département inconnu")
        try:
            start = _date(received)
            if start > day or (reminder is not None and _date(reminder) < start):
                errors.add("Chronologie de réception ou de relance invalide")
            if (state in CLOSED) != (end is not None) or (end is not None and not start <= _date(end) <= day):
                errors.add("Clôture et date incohérentes")
        except ValueError:
            errors.add("Date absente ou invalide")
        if staged is not None:
            from .case_batches import fingerprint
            key = fingerprint(ref.strip()) if isinstance(ref,str) and ref.strip() else None
            values = [(c.data_type, c.value) for c in row]
            staged.append((sheet.title, line, key, fingerprint(values)))
        if errors:
            issues[line].update(errors)
    return {"lignes": count, "à_revoir": len(issues),
            "anomalies": {line:sorted(issues[line]) for line in sorted(issues)}}


def review(path, day: date, staged=None):
    """Report row numbers and issue codes only. Source files stay local."""
    with ZipFile(path) as archive:
        if sum(item.file_size for item in archive.infolist()) > 32 * 1024 * 1024:
            raise ValueError("Classeur trop volumineux pour cette prévisualisation.")
    book = load_workbook(path, read_only=True, data_only=False, keep_links=False)
    try:
        if not set(SHEETS).issubset(book.sheetnames):
            raise ValueError("Les trois registres sont requis.")
        result = {}
        for name in SHEETS:
            sheet = book[name]
            if sheet.max_row and sheet.max_row > 50012:
                raise ValueError("Registre trop long pour cette prévisualisation.")
            result[name] = _review_sheet(sheet, day, staged)
        return result
    finally:
        book.close()


if __name__ == "__main__":
    import argparse
    import json
    from zoneinfo import ZoneInfo
    parser = argparse.ArgumentParser(description="Contrôle local des registres sans publication.")
    parser.add_argument("classeur", type=Path)
    parser.add_argument("--registre-local", type=Path, help="Journal SQLite réservé aux simulations synthétiques")
    args = parser.parse_args()
    try:
        day = datetime.now(ZoneInfo("Africa/Tunis")).date()
        if args.registre_local:
            from .case_batches import stage
            report = stage(args.classeur, day, args.registre_local)
        else:
            report = review(args.classeur, day)
    except Exception:
        parser.error("Classeur illisible. Vérifiez la taille, les trois onglets et les en-têtes en ligne 12.")
    print(json.dumps(report, ensure_ascii=False, indent=2))
    registers = report.get("registres", report)
    raise SystemExit(int(any(tab["à_revoir"] for tab in registers.values())))
