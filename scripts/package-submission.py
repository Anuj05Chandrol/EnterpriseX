from hashlib import sha256
from pathlib import Path
import os
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "release"
EXCLUDED = {"node_modules", ".venv", ".tools", ".next", ".data", ".git", ".npm-cache", ".pip-cache",
            ".pytest_cache", "__pycache__", "release", ".agents", ".codex", ".aws"}
ROOT_FILES = {
    ".dockerignore", ".env.example", ".gitignore", "CODEOWNERS.example", "docker-compose.yml",
    "docker-compose.app.yml", "next.config.ts", "next-env.d.ts", "package.json", "package-lock.json",
    "playwright.config.ts", "postcss.config.mjs", "tsconfig.json",
}


def included(path: Path):
    relative = path.relative_to(ROOT)
    if not path.is_file() or EXCLUDED.intersection(relative.parts):
        return False
    if path.name == ".env.local" or path.suffix in {".pyc", ".tsbuildinfo"}:
        return False
    if len(relative.parts) == 1:
        return path.name in ROOT_FILES or path.suffix == ".md" and path.name != "AGENTS.md"
    return relative.parts[0] in {"api", "app", "finance", "database", "docker", "docs", "evidence", "scripts", "tests", ".github"}


def main():
    OUT.mkdir(exist_ok=True)
    archive = OUT / "EnterpriseX-submission.zip"
    files = []
    for directory, folders, names in os.walk(ROOT):
        folders[:] = [name for name in folders if name not in EXCLUDED]
        files.extend(path for name in names if included(path := Path(directory) / name))
    files.sort()
    members = [path.relative_to(ROOT).as_posix() for path in files]
    with ZipFile(archive, "w", ZIP_DEFLATED) as package:
        for path, member in zip(files, members):
            package.write(path, "EnterpriseX/" + member)
    with ZipFile(archive) as package:
        assert package.testzip() is None
        assert "EnterpriseX/FINAL_SUBMISSION_REPORT.md" in package.namelist()
        assert all(not name.endswith("/.env.local") for name in package.namelist())
    checksum = sha256(archive.read_bytes()).hexdigest()
    (OUT / "SHA256SUMS.txt").write_text(checksum + "  " + archive.name + "\n", encoding="utf-8")
    print(f"{archive.name}: {len(members)} verified members")


if __name__ == "__main__":
    main()
