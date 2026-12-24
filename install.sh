#!/usr/bin/env bash
set -euo pipefail

echo "⚡ Installing Xelphryn for Linux..."

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js (v18+) is required. Install it via your package manager (e.g. sudo apt install nodejs) and re-run."
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE}")" && pwd)"
if [ -f "$SCRIPT_DIR/bin/xelphryn.cjs" ]; then
  REPO_DIR="$SCRIPT_DIR"
else
  REPO_DIR="$HOME/.local/share/xelphryn/repo"
  mkdir -p "$(dirname "$REPO_DIR")"
  if [ -d "$REPO_DIR/.git" ]; then
    git -C "$REPO_DIR" pull --ff-only
  else
    rm -rf "$REPO_DIR"
    git clone "https://github.com/Reblebro/XelphrynReblebro/Xelphryn.git" "$REPO_DIR"
  fi
fi

CFG_DIR="$HOME/.config/xelphryn"
mkdir -p "$CFG_DIR/plugins" "$CFG_DIR/themes"
chmod 700 "$CFG_DIR" "$CFG_DIR/plugins"

for f in "$REPO_DIR/plugins/"*.js; do
  [ -e "$f" ] || continue
  base="$(basename "$f")"
  if [ ! -f "$CFG_DIR/plugins/$base" ]; then
    cp "$f" "$CFG_DIR/plugins/$base"
    chmod 600 "$CFG_DIR/plugins/$base"
  fi
done

pkill -fi discord || true
sleep 1
node "$REPO_DIR/bin/xelphryn.cjs" patch stable || true

if command -v systemctl >/dev/null 2>&1; then
  mkdir -p "$HOME/.config/systemd/user"
  printf "[Unit]\nDescription=Watch Discord updates\n\n[Path]\nPathModified=%s/.config/discord\n\n[Install]\nWantedBy=default.target\n" "$HOME" > "$HOME/.config/systemd/user/xelphryn-repatch.path"
  printf "[Unit]\nDescription=Auto-repatch Discord\n\n[Service]\nType=oneshot\nExecStart=/usr/bin/node %s/bin/xelphryn.cjs patch stable\n" "$REPO_DIR" > "$HOME/.config/systemd/user/xelphryn-repatch.service"
  systemctl --user daemon-reload
  systemctl --user enable --now xelphryn-repatch.path || true
fi

echo "✅ Xelphryn installed! Launch Discord and open User Settings -> Xelphryn."
