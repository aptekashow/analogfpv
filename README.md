# AnalogFPV

Windows desktop application for analog FPV 5.8 GHz and HDZero reception, using the original Kepyur receiver and decoder.

## Build

The `rebuild/electron-wasm` branch builds the receiver WebAssembly from the pinned Kepyur source and packages it inside one Windows x64 Electron installer.

Run the app normally for reception. To open the built-in receiver diagnostics panel, start it with:

```powershell
AnalogFPV.exe --diagnostics
```

The diagnostics panel reports the receiver's existing telemetry:

- USB speed (USB 2 / USB 3), adapter state, instability, restarts and reopens;
- number of active RF paths and per-path SNR when the receiver reports it;
- overall analog SNR, DSP/decode load, dropped radio/decode banks;
- video sync lock, losses, reacquisitions, rephases and holding state;
- measured pipeline latency and frame delivery counters.

The counters are not interchangeable: radio-bank drops and decoder-queue drops are software pipeline counters; video losses/reacquisitions describe analog sync tracking. The app does not invent a USB packet-error count when the backend does not expose one.

## Hardware

The radio engine expects a compatible RTL8812BU-based receiver. Cudy WU1400 V1.0 is the target adapter being evaluated, but support must be confirmed against its USB VID:PID and a live Windows USB 3 test. A successful software build does not prove hardware reception.

Use a direct USB 3 port, not a USB 2 port or hub, for full-rate reception. On USB 2, the receiver may start in a reduced mode or fail to sustain the stream.

## Development status

The installer and the receiver build are separate validation steps. Hardware reception, video stability and recording must still be tested on the target PC and adapter before calling a release hardware-ready.

## Licensing

AnalogFPV's desktop shell and the separately built Kepyur receiver have different licensing obligations. The receiver build retrieves the pinned upstream source and preserves its original GPL-2.0 license. See the receiver's third-party notices.
