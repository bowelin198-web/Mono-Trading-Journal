"""Optional desktop launcher. Only the six static assets are served on loopback."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import webbrowser

class StaticFiles(SimpleHTTPRequestHandler):
    def send_head(self):
        if urlsplit(self.path).path not in {"/", "/index.html", "/style.css", "/personal.css",
                                           "/script.js", "/mono.svg", "/NOTICES.txt"}:
            self.send_error(404)
            return None
        return super().send_head()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

if __name__ == "__main__":
    folder = Path(__file__).resolve().parent / "dist"
    handler = partial(StaticFiles, directory=str(folder))
    try:
        server = ThreadingHTTPServer(("127.0.0.1", 8765), handler)
    except OSError:
        raise SystemExit("不能使用本机端口 8765，请检查是否已启动 MONO。Port 8765 unavailable.")
    with server:
        address = "http://127.0.0.1:8765/"
        print("MONO · " + address + "   |   按 Ctrl+C 停止 / Stop: Ctrl+C", flush=True)
        webbrowser.open(address)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
