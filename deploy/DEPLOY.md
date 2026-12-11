# Deploying TokenGlass

TokenGlass supports four deployment patterns, from a zero-setup local preview to an 18 MB multi-machine self-hosted cloud dashboard.

---

## 1. Local Single-Machine Dashboard (Zero Dependencies)

```bash
# Try the 180-day synthetic multi-machine demo immediately
python3 cli.py demo --open

# Or scan your real local Claude Code / Codex / Gemini CLI / OpenCode logs
python3 cli.py serve --open
```

---

## 2. Static Export (GitHub Pages / Cloudflare Pages / Vercel)

Bundle the web UI and a point-in-time `data/usage.json` snapshot into a static directory:

```bash
python3 cli.py export --out dist/
# Deploy dist/ to GitHub Pages, Cloudflare Pages, or Netlify
```

The frontend automatically falls back from `/api/usage` to `./data/usage.json` when hosted statically.

---

## 3. Docker Compose (Self-Hosted Multi-Machine)

```bash
export TOKENGLASS_TOKEN=$(openssl rand -hex 32)
docker compose -f deploy/docker-compose.yml up -d --build
```

Then push telemetry from each laptop, workstation, or cloud box:

```bash
echo "$TOKENGLASS_TOKEN" > ~/.tokenglass.token && chmod 600 ~/.tokenglass.token

python3 cli.py push \
  --url http://127.0.0.1:8765 \
  --token-file ~/.tokenglass.token \
  --machine-id macbook-pro \
  --machine-label "MacBook Pro" \
  --machine-icon macbook
```

---

## 4. Ultra-Light Go Binary + SQLite WAL (~18 MB RAM)

Ideal for a 1 GB–2 GB VPS (e.g. AWS Lightsail / EC2 `t3.small` / Hetzner CX22) behind **Tailscale HTTPS** or **Caddy**.

### Build Static Binary

```bash
cd server
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags="-s -w" -o tokenglass-server .
```

### Install systemd Service

```bash
sudo mkdir -p /opt/tokenglass /var/lib/tokenglass /etc/tokenglass
sudo cp tokenglass-server /opt/tokenglass/
sudo cp -r ../web ../pricing.json /opt/tokenglass/
openssl rand -hex 32 | sudo tee /etc/tokenglass/ingest.token >/dev/null
sudo chmod 600 /etc/tokenglass/ingest.token

sudo cp ../deploy/systemd/tokenglass.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now tokenglass
```

### Expose Securely with Tailscale Serve (Zero Public Exposure)

```bash
sudo tailscale serve --bg --https=8444 http://127.0.0.1:8765
```

Or with **Caddy** for a public custom domain with automatic TLS:

```caddyfile
stats.example.com {
    reverse_proxy 127.0.0.1:8765
}
```

### Schedule Automatic Push Every 10 Minutes

- **macOS**: Copy `deploy/launchd/com.tokenglass.push.plist.example` to `~/Library/LaunchAgents/dev.tokenglass.push.plist`, update paths/URL, and load via `launchctl load -w ~/Library/LaunchAgents/dev.tokenglass.push.plist`.
  > **macOS TCC Tip**: If your AI CLI stores logs on an external volume, `launchd` agents without Full Disk Access may get `PermissionError`. TokenGlass detects this automatically and omits `min_date` on partial pushes so your previously synced server history is never overwritten!
- **Linux**: Install `deploy/systemd/tokenglass-push.service` and `tokenglass-push.timer`, then `sudo systemctl enable --now tokenglass-push.timer`.
