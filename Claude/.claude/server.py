import sys, os, socket, mimetypes

root = sys.argv[1]
port = int(sys.argv[2])
os.chdir(root)

def handle(conn):
    try:
        data = conn.recv(4096).decode()
        if not data:
            return
        line = data.split('\r\n')[0]
        parts = line.split()
        if len(parts) < 2:
            return
        path = parts[1].split('?')[0].lstrip('/')
        if path == '':
            path = 'fleet-management.html'
        fpath = os.path.join(root, path)
        fpath = os.path.normpath(fpath)
        if not fpath.startswith(root):
            conn.send(b'HTTP/1.0 403\r\n\r\n')
            return
        if not os.path.isfile(fpath):
            conn.send(b'HTTP/1.0 404\r\n\r\n')
            return
        with open(fpath, 'rb') as f:
            body = f.read()
        ctype, _ = mimetypes.guess_type(fpath)
        if ctype is None:
            ctype = 'application/octet-stream'
        conn.send(f'HTTP/1.0 200\r\nContent-Type: {ctype}\r\nContent-Length: {len(body)}\r\n\r\n'.encode() + body)
    except Exception as e:
        try:
            conn.send(f'HTTP/1.0 500\r\n\r\n{str(e)}'.encode())
        except:
            pass
    finally:
        conn.close()

s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
s.bind(('127.0.0.1', port))
s.listen(5)
print(f"Serving {root} on http://127.0.0.1:{port}")
while True:
    conn, _ = s.accept()
    handle(conn)
