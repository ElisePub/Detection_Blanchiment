"""Lance le backend et le frontend ensemble. La base doit déjà être installée (python bd/installer.py).

  python demarrer.py       puis ouvrir http://localhost:5173       Ctrl+C pour arrêter
"""
import os
import shutil
import subprocess
import sys
import time
import venv
from pathlib import Path

RACINE = Path(__file__).resolve().parent
BACK, FRONT = RACINE / "backend", RACINE / "frontend"
PYTHON = BACK / ".venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")


def main() -> None:
    npm = shutil.which("npm")
    if not npm:
        sys.exit("npm est introuvable : installez Node.js 22 ou plus récent (https://nodejs.org)")
    if not PYTHON.exists():
        print("Préparation du backend...", flush=True)
        venv.create(BACK / ".venv", with_pip=True)
    subprocess.run([str(PYTHON), "-m", "pip", "install", "-q", "--disable-pip-version-check",
                    "-r", "requirements.txt"], cwd=BACK, check=True)
    if not (FRONT / "node_modules").exists():
        print("Préparation du frontend...", flush=True)
        subprocess.run([npm, "ci"], cwd=FRONT, check=True)
    vite = FRONT / "node_modules" / "vite" / "bin" / "vite.js"
    services = []
    try:
        services.append(subprocess.Popen([str(PYTHON), "-m", "uvicorn", "app.main:app", "--port", "8000"], cwd=BACK))
        services.append(subprocess.Popen([shutil.which("node"), str(vite), "--strictPort"], cwd=FRONT))
        print("\nInterface : http://localhost:5173     API : http://localhost:8000/docs\n", flush=True)
        while all(s.poll() is None for s in services):
            time.sleep(1)
        print("Un des deux services s'est arrêté : lisez le message ci-dessus.")
    except KeyboardInterrupt:
        pass
    finally:
        for s in services:
            s.terminate()


if __name__ == "__main__":
    main()
