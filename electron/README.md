# Windows shell

Electron serves the bundled Kepyur WebAssembly site from a loopback HTTP origin with COOP/COEP headers. This gives Chromium a secure context for WebUSB and cross-origin isolation for the receiver's WebAssembly threads.

Only the documented RTL8812BU USB IDs are granted by the Electron USB permission handlers. Hardware reception must be verified on a Windows 11 machine with a USB 3 port and the adapter bound to WinUSB.
