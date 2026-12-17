from pathlib import Path
import os
import uvicorn


def main():
    for line in Path(".env.local").read_text().splitlines():
        if "=" in line and not line.startswith("#"):
            name, value = line.split("=", 1)
            os.environ.setdefault(name, value)
    os.environ.setdefault("REPORTING_KEY", os.environ["JWT_SECRET"])
    uvicorn.run("finance.main:app", host="127.0.0.1", port=8000)


if __name__ == "__main__":
    main()
