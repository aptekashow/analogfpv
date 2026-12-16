# Third-party notices

## Radio and DSP backend

The desktop radio backend is retrieved at build time from its original upstream source repository at tag `v0.0.3` by `scripts/build_backend_wsl.sh`. It is licensed under GNU GPL version 2. The upstream source tree and its original `LICENSE`, copyright notices, and dependency notices are retained by the build process.

This repository does not vendor or modify those backend sources. The desktop GUI communicates with the separately built backend as a process.

If a compiled backend binary is redistributed, the distributor must comply with GPL-2.0, including providing the complete corresponding source and preserving all required notices. The CI artifact includes the upstream GPL-2.0 license and source revision metadata; the build recipe in this repository identifies the exact source tag and dependencies.
