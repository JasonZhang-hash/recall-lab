# Recall Lab — Server Edition

This edition keeps the standalone interface and question bank, but stores learning state in SQLite through a same-origin FastAPI API.

## Run on this computer

Double-click `start-server.bat`, then open:

`http://127.0.0.1:8765`

The first launch creates `.venv`, installs the two dependencies, and creates `data/recall-lab.sqlite3`. Later launches reuse them.

## Architecture

- `static/index.html` — the same Recall Lab interface and 1,113-card bank.
- `GET /api/state` — loads the saved learning state and returns a strong ETag.
- `PUT /api/state` — validates and writes the complete state when `If-Match` matches the current ETag.
- `GET /api/health` — lightweight health check.
- SQLite WAL — allows readers and the writer to proceed concurrently on one host.
- Browser localStorage — remains a cache/fallback if the server becomes temporarily unreachable.

The server defaults to `127.0.0.1`, so it is not reachable from other devices.

## Phone layout

The same URL automatically switches to a portrait phone interface on narrow touch screens. Practice becomes a single-column flow, the four memory ratings appear in a fixed tray above the bottom navigation after each answer, and expanded chapter statistics become stacked cards. No setting or separate mobile page is required; desktop sizing remains unchanged.

To use it from a phone on the same trusted Wi-Fi, double-click `start-server-lan.bat` and open one of the displayed `Phone URL` addresses on the phone. Keep the terminal open while studying. Windows may ask whether Python can use the private network; the launcher itself does not alter firewall settings.

## Temporary external link

Double-click `start-server-external.bat` to create a temporary HTTPS link through Cloudflare Tunnel. The first run downloads the official `cloudflared` Windows executable into this folder. Set a password when prompted, then open the printed `https://…trycloudflare.com` URL on the phone from any network. The browser will ask for username `recall` and the password you set.

This launcher keeps Recall Lab bound to `127.0.0.1`; it does not open router ports or add firewall rules. The public URL changes each time the launcher starts and stops as soon as its window closes. Cloudflare Quick Tunnels are intended for short-lived testing/personal access, not a permanent deployment.

## LAN or remote deployment

For a trusted LAN, `start-server-lan.bat` binds Uvicorn to `0.0.0.0`. If the phone cannot connect, confirm both devices are on the same private network and that Windows Firewall permits Python on private networks. Do not expose that configuration directly to the public internet.

For remote access, put the app behind a reverse proxy or managed platform that provides:

- HTTPS termination;
- user authentication and rate limiting;
- a persistent volume mounted at `/app/data`;
- automated restart and backups.

Docker example:

```powershell
docker build -t recall-lab-server .
docker run --rm -p 127.0.0.1:8765:8765 -v recall-lab-data:/app/data recall-lab-server
```

## State conflict behavior

Every save includes the version received from the latest load. If another client saved first, the API returns `412 Precondition Failed`; the browser reloads the newer server copy instead of silently overwriting it.

## Backup

Stop the server and copy `data/recall-lab.sqlite3`. If WAL files are present, copy the whole `data` directory together or run a SQLite backup/checkpoint first.
