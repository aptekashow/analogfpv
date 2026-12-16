# AnalogFPV

Windows desktop application for analog FPV 5.8 GHz and HDZero video reception.

## Development status

Active development is in the [develop/windows-desktop](https://github.com/aptekashow/analogfpv/tree/develop/windows-desktop) branch.

The development branch contains the PySide6 desktop interface, a process bridge for the real radio backend, Windows GUI packaging workflow, and a WSL2 setup/build path for the Linux desktop radio backend.

**There is no hardware-ready release yet.** The GUI is implemented, but the radio backend still needs a successful build and live verification with the target USB adapter. The backend is not vendored in this repository and the application does not simulate reception.

## Important hardware note

Adapter support depends on the exact chipset, USB VID:PID and hardware revision. A product name alone is not enough to confirm compatibility.

## License

The desktop application and the separately built radio backend have different licensing obligations. The backend build script retrieves its upstream source and preserves its original GPL-2.0 license. See the development branch for build instructions and third-party details.
