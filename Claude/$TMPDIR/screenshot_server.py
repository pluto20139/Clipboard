#!/usr/bin/env python3
"""Tiny HTTP server to receive screenshots from the browser."""
import http.server
import base64
import os
import json
import re

OUTPUT_DIR = "/Users/Zhuanz1/Desktop/AI文件夹/Claude/axure-exports"
os.makedirs(OUTPUT_DIR, exist_ok=True)

class ScreenshotHandler(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        content_length = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(content_length)
        data = json.loads(body)

        filename = data['filename']
        image_b64 = data['image']

        # Remove data URL prefix if present
        if ',' in image_b64:
            image_b64 = image_b64.split(',', 1)[1]

        image_data = base64.b64decode(image_b64)
        filepath = os.path.join(OUTPUT_DIR, filename)

        with open(filepath, 'wb') as f:
            f.write(image_data)

        print(f'Saved: {filename} ({len(image_data):,} bytes)')

        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        self.wfile.write(json.dumps({'ok': True, 'filepath': filepath}).encode())

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

    def log_message(self, format, *args):
        pass  # Suppress logs

if __name__ == '__main__':
    server = http.server.HTTPServer(('127.0.0.1', 9001), ScreenshotHandler)
    print(f'Screenshot receiver listening on http://127.0.0.1:9001')
    print(f'Output directory: {OUTPUT_DIR}')
    server.serve_forever()
