#!/usr/bin/env bash
set -euo pipefail
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
node "$REPO_DIR/bin/xelphryn.cjs" patch stable || true
mkdir -p "$HOME/.config/systemd/user"
printf "[Unit]\nDescription=Watch Discord updates\n\n[Path]\nPathModified=%s/.config/discord\n\n[Install]\nWantedBy=default.target\n" "$HOME" > "$HOME/.config/systemd/user/xelphryn-repatch.path"
printf "[Unit]\nDescription=Auto-repatch Discord\n\n[Service]\nType=oneshot\nExecStart=/usr/bin/node %s/bin/xelphryn.cjs patch stable\n" "$REPO_DIR" > "$HOME/.config/systemd/user/xelphryn-repatch.service"
systemctl --user daemon-reload
systemctl --user enable --now xelphryn-repatch.path
echo "Xelphryn installed & auto-repatch watcher enabled!"
