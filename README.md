# AnalogFPV

Windows desktop control panel for receiving analog FPV 5.8 GHz and HDZero video with supported USB SDR adapters.

## Project status

This repository is the Windows desktop application and packaging layer. The radio/DSP backend is included as a pinned source dependency in `vendor/radio-core`. The Windows GUI and the radio backend are separate processes so that the UI remains responsive during scanning and decoding.

**Hardware support is adapter-specific.** The first supported adapter family is Realtek RTL8812BU. Confirm the exact USB ID and chipset before purchasing or connecting an adapter. A product name alone is not enough: revisions can use different chipsets.

## Windows architecture

The current backend build system is Linux/Nix-first. The Windows application is designed to run the backend inside WSL2 and communicate with it through standard input/output. This avoids pretending that a Linux-only USB/radio build is a native Windows executable. USB access from WSL2 requires USB/IP forwarding (usbipd-win) and is documented in `docs/WINDOWS_SETUP_RU.md`.

The GUI can be developed and packaged independently. A release is not considered hardware-ready until the backend builds, the USB adapter is visible inside WSL2, and live video is verified on the target hardware.

## Build the Windows GUI

Requires Python 3.11+ and Windows 10/11:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python app\main.py
```

## License and third-party notices

The application-specific files are licensed under MIT. The radio/DSP dependency retains its own GPL-2.0 license and copyright notices. See `THIRD_PARTY_NOTICES.md` and the license files inside `vendor/radio-core`. Changes to or distribution of the GPL-covered backend must comply with GPL-2.0, including providing the corresponding source.

## Disclaimer

AnalogFPV is an independent community project and is not affiliated with the manufacturers of FPV video systems or USB adapters.
