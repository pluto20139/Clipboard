#!/usr/bin/env python3
"""HTTP server that proxies Axure preview and saves screenshots."""
import http.server
import urllib.request
import os
import json
import base64
import re
import urllib.parse

AXURE_BASE = "http://127.0.0.1:32768"
OUTPUT_DIR = "/Users/Zhuanz1/Desktop/AI文件夹/Claude/axure-exports"
PORT = 9002

os.makedirs(OUTPUT_DIR, exist_ok=True)

class ProxyHandler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        """Proxy requests to Axure preview server."""
        try:
            url = AXURE_BASE + self.path
            req = urllib.request.Request(url, headers={
                'User-Agent': 'Mozilla/5.0'
            })
            resp = urllib.request.urlopen(req, timeout=10)
            data = resp.read()
            content_type = resp.headers.get('Content-Type', 'text/html')

            self.send_response(200)
            self.send_header('Content-Type', content_type)
            self.send_header('Access-Control-Allow-Origin', '*')
            self.send_header('Content-Length', len(data))
            self.end_headers()
            self.wfile.write(data)
        except Exception as e:
            self.send_response(502)
            self.send_header('Content-Type', 'text/plain')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(f"Proxy error: {e}".encode())

    def do_POST(self):
        """Receive and save screenshots."""
        if self.path == '/screenshot':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length)
            data = json.loads(body)

            filename = data['filename']
            image_b64 = data['image']
            if ',' in image_b64:
                image_b64 = image_b64.split(',', 1)[1]

            image_data = base64.b64decode(image_b64)
            filepath = os.path.join(OUTPUT_DIR, filename)
            with open(filepath, 'wb') as f:
                f.write(image_data)

            print(f'SAVED: {filename} ({len(image_data):,} bytes)')

            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(json.dumps({'ok': True, 'file': filepath}).encode())
        else:
            self.send_response(404)
            self.end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

    def log_message(self, format, *args):
        if '/screenshot' in str(args):
            print(format % args)

if __name__ == '__main__':
    server = http.server.HTTPServer(('127.0.0.1', PORT), ProxyHandler)
    print(f'Proxy server: http://127.0.0.1:{PORT}')
    print(f'Proxying to: {AXURE_BASE}')
    print(f'Output: {OUTPUT_DIR}')
    server.serve_forever()
