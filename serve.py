"""Run the site locally: python serve.py  (opens http://localhost:8000)"""
import http.server, socketserver, webbrowser

PORT = 8000
with socketserver.TCPServer(("", PORT), http.server.SimpleHTTPRequestHandler) as server:
    webbrowser.open(f"http://localhost:{PORT}")
    print(f"Serving on http://localhost:{PORT}  (Ctrl+C to stop)")
    server.serve_forever()
