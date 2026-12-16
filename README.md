# AnalogFPV

Windows desktop application project for analog FPV 5.8 GHz and HDZero reception.

## Current development state

This is the initial project setup. The Windows GUI, packaging pipeline and radio backend integration are being developed in stages. **A working receiver or hardware-ready installer is not available yet.**

The upstream radio/DSP source uses a Linux/Nix-oriented build and USB streaming stack. A Windows application alone cannot access the radio or decode video; the backend must also be built and connected. We will only mark a release as ready after CI builds the application and the backend, and live reception is tested with a supported adapter.

## Hardware

The backend source currently targets Realtek RTL8812BU-based USB adapters. Compatibility must be checked by the exact USB VID:PID and hardware revision. Do not assume every product sold under one model name uses the same chipset.

## Windows GUI development

Requires Python 3.11+ and Windows 10/11:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python app\main.py
```

## Third-party code and licensing

The radio/DSP implementation is developed upstream by its respective authors and has its own license and notices. Before vendoring, modifying, or distributing it, this project will pin the exact source revision and preserve all required notices and source-code obligations. The desktop application license will be documented separately.

## Roadmap

- [x] Create dedicated repository and project identity.
- [ ] Implement Windows desktop interface.
- [ ] Integrate and build the radio/DSP backend.
- [ ] Add adapter discovery and connection diagnostics.
- [ ] Add analog and HDZero scanning, tuning and video display.
- [ ] Build and publish a Windows x64 package.
- [ ] Verify live video on physical hardware.
