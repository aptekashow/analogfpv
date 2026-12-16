# AnalogFPV

Windows desktop project for analog FPV 5.8 GHz and HDZero.

## Current implementation

The first Windows desktop interface is now in the repository:

- Dark control-room layout with live video panel.
- Analog / HDZero / combined scan selection.
- Manual frequency tuning, antenna diversity and gain controls.
- Receiver telemetry, discovered pilots and RGB frame display.
- Separate radio process bridge; no simulated receiver status.

See [Russian desktop instructions](README_RU.md).

## Radio backend status

The desktop GUI is implemented, but a verified Windows radio executable is **not yet included**. The original C++ radio source builds through a Linux/Nix-oriented desktop toolchain. A working source tree is not the same as a tested Windows binary. The GUI currently requires a separately built `kp_live` executable and will report a missing backend instead of pretending to receive video.

The Windows Actions workflow packages and uploads the GUI only. It does not claim to build or include the radio backend.

## Adapter compatibility

Use exact USB VID:PID and hardware revision. The upstream hardware table lists TP-Link Archer T4U v3 (`2357:0115`), T3U (`2357:012d`), T3U Plus (`2357:0138`), and likely-compatible but untested RTL8812BU devices (`0bda:b812`). Other models need verification.

## Development

- Python 3.12+
- PySide6
- PyInstaller

```powershell
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python app\main.py
```

A Windows Actions workflow is configured to package the GUI. The Linux backend workflow is configured to build the pinned radio executable for use through WSL2. Workflow execution and live reception still need to be verified. See [WSL2 setup](docs/WSL2_BACKEND_RU.md).
