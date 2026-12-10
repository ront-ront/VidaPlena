"""Read-only structural audit; does not certify implementation or production."""

import hashlib
import json
import re
from datetime import datetime, timezone
from pathlib import Path

root = Path(__file__).resolve().parents[2]
expected = {
    f"{prefix}-{number:03d}"
    for prefix, maximum in [("RF", 32), ("RNF", 25), ("RN", 12), ("UI", 16)]
    for number in range(1, maximum + 1)
}
specs = {}
errors = []
inputs = []


def read(path):
    inputs.append(path)
    return path.read_text()


def metadata(text, name):
    match = re.search(rf"^- \*\*{name}:\*\* (.+)$", text, re.M)
    if not match:
        raise ValueError(f"Metadado ausente: {name}")
    return match.group(1)


for folder, prefix, maximum in [("backend", "BE", 54), ("frontend", "FE", 46)]:
    for path in sorted((root / "specs" / folder).glob(f"{prefix}-*.md")):
        text = read(path)
        identifier = re.match(r"(?:BE|FE)-\d{3}", path.name).group()
        if not 1 <= int(identifier.split("-")[1]) <= maximum:
            errors.append(f"ID de spec desconhecido: {identifier}")
        if identifier in specs:
            errors.append(f"ID duplicado: {identifier}")
        try:
            required = set(re.findall(r"(?:RNF|RF|RN|UI)-\d{3}", metadata(text, "Requisitos cobertos")))
            deps = set(re.findall(r"(?:BE|FE)-\d{3}", metadata(text, "Depende de")))
            for field in ["Software", "Milestone", "Status"]:
                metadata(text, field)
            if required - expected:
                errors.append(f"{identifier}: requisitos desconhecidos {sorted(required - expected)}")
            if not required:
                errors.append(f"{identifier}: sem requisitos")
            if re.findall(r"^## ([1-8])\.", text, re.M) != list("12345678"):
                errors.append(f"{identifier}: oito seções inválidas")
            criteria = text.split("## 5.", 1)[1].split("## 6.", 1)[0]
            checks = re.findall(r"^- \[([ x])\] (.+)$", criteria, re.M)
            if not checks:
                errors.append(f"{identifier}: sem critérios em checklist")
            specs[identifier] = dict(path=str(path.relative_to(root)), requirements=sorted(required), dependencies=sorted(deps), criteria=[dict(checked=flag == "x", text=line) for flag, line in checks])
        except (ValueError, IndexError) as error:
            errors.append(f"{identifier}: {error}")
    for number in range(1, maximum + 1):
        if f"{prefix}-{number:03d}" not in specs:
            errors.append(f"Spec ausente: {prefix}-{number:03d}")

covered = {requirement for spec in specs.values() for requirement in spec["requirements"]}
for requirement in sorted(expected - covered):
    errors.append(f"Requisito sem spec: {requirement}")
visited, visiting = set(), set()


def visit(identifier):
    if identifier in visiting:
        errors.append(f"Ciclo: {identifier}")
        return
    if identifier in visited:
        return
    visiting.add(identifier)
    for dep in specs[identifier]["dependencies"]:
        if dep not in specs:
            errors.append(f"Dependência ausente: {identifier} -> {dep}")
        else:
            visit(dep)
    visiting.remove(identifier)
    visited.add(identifier)


for identifier in specs:
    visit(identifier)
matrix = read(root / "specs/02-traceability-matrix.md")
primary = matrix.split("## Cobertura\n", 1)[1].split("## Verificações", 1)[0]
matrix_ids = re.findall(r"^\| ((?:RNF|RF|RN|UI)-\d{3}) \|", primary, re.M)
if set(matrix_ids) != expected or len(matrix_ids) != len(expected):
    errors.append("Matriz principal não contém exatamente os85 requisitos")


def normalize(route):
    route = route.split("?", 1)[0]
    parts = [part for part in route.split("/") if part and not part.startswith("(")]
    return "/" + "/".join(re.sub(r"\[[^]]+\]", "[]", part) for part in parts)


pages = {normalize(str(path.parent.relative_to(root / "apps/frontend/src/app"))) for path in (root / "apps/frontend/src/app").rglob("page.tsx")}
screens = read(root / "specs/frontend/screens-map.md")
routes = set()
screen_rows = []
for line in screens.splitlines():
    if not line.startswith("| `/"):
        continue
    route_cell = line.split("|")[1]
    row_routes = re.findall(r"`(/[^`]*)`", route_cell)
    references = re.findall(r"FE-\d{3}", line)
    if not references or any(ref not in specs for ref in references):
        errors.append(f"Tela sem FE válida: {route_cell}")
    for route in row_routes:
        routes.add(route)
        if normalize(route) not in pages:
            errors.append(f"Rota sem page.tsx: {route}")
    screen_rows.append(dict(routes=row_routes, frontend_specs=references))

digest = hashlib.sha256()
for path in sorted(set(inputs)):
    digest.update(str(path.relative_to(root)).encode() + b"\0" + path.read_bytes() + b"\0")
result = dict(recorded_at=datetime.now(timezone.utc).isoformat(), result="passed" if not errors else "failed", input_digest_sha256=digest.hexdigest(), spec_count=len(specs), requirement_count=len(expected), matrix_rows=len(matrix_ids), screen_rows=len(screen_rows), routes=len(routes), errors=errors, coverage={key: sorted(identifier for identifier, spec in specs.items() if key in spec["requirements"]) for key in sorted(expected)}, screens=screen_rows, m4_acceptance={identifier: spec["criteria"] for identifier, spec in specs.items() if identifier in {"BE-048", "BE-049", "BE-050", "BE-051", "BE-052", "FE-035", "FE-036", "FE-037", "FE-038"}}, limits=["Verifica estrutura, cobertura documental e rotas existentes; não prova execução ou aceite clínico.", "Checkboxes refletem declarações das specs e precisam das evidências humanas/de teste citadas nelas."])
result["route_occurrences"] = sum(len(row["routes"]) for row in screen_rows)
result["checker_sha256"] = hashlib.sha256(Path(__file__).read_bytes()).hexdigest()
print(json.dumps(result, ensure_ascii=False, indent=2))
raise SystemExit(bool(errors))
