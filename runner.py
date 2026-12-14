"""Serwuje prezentację i uruchamia kod z komórek (POST /run) w prawdziwym CPythonie.

    python runner.py   ->   http://127.0.0.1:8765/concurrency.html
"""
import json, os, signal, subprocess, sys, tempfile, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PORT, TIMEOUT = 8765, 30
# tylko strona z tego serwera może uruchamiać kod (nie obce strony w przeglądarce)
ALLOWED = {f"http://127.0.0.1:{PORT}", f"http://localhost:{PORT}"}
# "fork": procesy ProcessPoolExecutor widzą funkcje zdefiniowane w komórce
HEADER = "import multiprocessing; multiprocessing.set_start_method('fork', force=True)\n"


def kill(proc):  # cała grupa procesów, razem z workerami puli
    try:
        os.killpg(proc.pid, signal.SIGKILL)
    except ProcessLookupError:
        pass


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):  # po `quarto render` zwykłe F5 pokazuje świeże pliki
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_POST(self):
        if self.path != "/run" or self.headers.get("Origin") not in ALLOWED:
            return self.send_error(403)
        data = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        with tempfile.TemporaryDirectory() as tmp:
            with open(os.path.join(tmp, "cell.py"), "w", encoding="utf-8") as f:
                f.write(HEADER + data["setup"] + "\n" + data["code"])
            proc = subprocess.Popen([sys.executable, "-u", "cell.py"], cwd=tmp,
                                    stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                    start_new_session=True)
            timer = threading.Timer(TIMEOUT, kill, [proc])
            timer.start()
            try:
                self.send_response(200)
                self.send_header("Content-Type", "text/plain; charset=utf-8")
                self.end_headers()
                while chunk := os.read(proc.stdout.fileno(), 4096):
                    self.wfile.write(chunk)
                if code := proc.wait():
                    self.wfile.write(f"\n[kod wyjścia {code}]\n".encode())
            except BrokenPipeError:
                pass
            finally:
                timer.cancel()
                kill(proc)
                proc.wait()
                proc.stdout.close()


os.chdir(os.path.dirname(os.path.abspath(__file__)))
print(f"http://127.0.0.1:{PORT}/concurrency.html  (Ctrl+C kończy)")
try:
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
except KeyboardInterrupt:
    pass
