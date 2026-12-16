#!/usr/bin/env bash
# Build the pinned desktop radio backend inside Ubuntu on WSL2.
set -euo pipefail

sudo apt-get update
sudo apt-get install -y build-essential cmake ninja-build pkg-config libusb-1.0-0-dev \
  binutils-mipsel-linux-gnu xxd git python3 udev

ROOT="$HOME/analogfpv-radio-src"
if [ ! -d "$ROOT/.git" ]; then
  git clone --branch v0.0.3 --depth 1 https://github.com/gilankpam/kepyur.git "$ROOT"
fi

cd "$ROOT"
git submodule update --init third_party/libusb third_party/wifi-sdr
git -C third_party/wifi-sdr submodule update --init external/devourer

export KEPYUR_MIPS_PREFIX="mipsel-linux-gnu-"
scripts/build-desktop.sh

# Give libusb access to the supported USB adapter IDs inside WSL.
sudo tee /etc/udev/rules.d/70-analogfpv-usb.rules >/dev/null <<'RULES'
SUBSYSTEM=="usb", ATTR{idVendor}=="2357", ATTR{idProduct}=="0115", MODE="0666"
SUBSYSTEM=="usb", ATTR{idVendor}=="2357", ATTR{idProduct}=="012d", MODE="0666"
SUBSYSTEM=="usb", ATTR{idVendor}=="2357", ATTR{idProduct}=="0138", MODE="0666"
SUBSYSTEM=="usb", ATTR{idVendor}=="0bda", ATTR{idProduct}=="b812", MODE="0666"
RULES
sudo udevadm control --reload-rules 2>/dev/null || true

mkdir -p "$HOME/.local/bin"
install -m 0755 build/desktop/kp_live "$HOME/.local/bin/analogfpv-kp-live"
echo
echo "Radio backend built successfully:"
echo "$HOME/.local/bin/analogfpv-kp-live"
