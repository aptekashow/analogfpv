from __future__ import annotations

import json
import os
from pathlib import Path
from PySide6.QtCore import QObject, QProcess, Signal


class RadioBackend(QObject):
    status = Signal(dict)
    log = Signal(str)
    error = Signal(str)
    finished = Signal(int)
    frame = Signal(bytes, int, int)

    def __init__(self, parent=None):
        super().__init__(parent)
        self.process = QProcess(self)
        self.process.setProcessChannelMode(QProcess.ProcessChannelMode.SeparateChannels)
        self.process.readyReadStandardError.connect(self._read_stderr)
        self.process.readyReadStandardOutput.connect(self._read_stdout)
        self.process.errorOccurred.connect(lambda e: self.error.emit(self.process.errorString()))
        self.process.finished.connect(self._finished)
        self._stderr = bytearray()
        self._stdout = bytearray()
        self._width = 0
        self._height = 0
        self._last_status = {}
        self._wsl_distro = None
        self._wsl_binary = None

    @property
    def running(self) -> bool:
        return self.process.state() != QProcess.ProcessState.NotRunning

    def start(self, executable: str, mode: str, frequency: float = 5769.0,
              system: str = "analog", antennas: str = "1", gain: str = "auto"):
        if self.running:
            self.stop()
        args = ["--antennas", antennas, "--gain", gain, "--frames", "--strips"]
        if mode == "scan":
            args += ["--scan", system]
        else:
            args += ["--watch", f"{frequency:.3f}", "--kind", system]
        target = executable.strip()
        if target.lower().startswith("wsl://"):
            route = target[6:].split("/", 1)
            if len(route) != 2 or not route[0] or not route[1]:
                self.error.emit("Формат WSL-пути: wsl://Ubuntu/home/user/path/kp_live")
                return False
            program = "wsl.exe"
            self._wsl_distro = route[0]
            self._wsl_binary = "/" + route[1].lstrip("/")
            args = ["-d", route[0], "--", self._wsl_binary] + args
        else:
            exe = Path(target).expanduser()
            if not exe.is_file():
                self.error.emit(f"Не найден радиобэкенд: {exe}")
                return False
            program = str(exe)
            self._wsl_distro = None
            self._wsl_binary = None
        self._stderr.clear()
        self._stdout.clear()
        self._width = self._height = 0
        self.process.start(program, args)
        if not self.process.waitForStarted(4000):
            self.error.emit(self.process.errorString())
            return False
        return True

    def stop(self):
        if not self.running:
            return
        if self._wsl_distro and self._wsl_binary:
            # Send SIGINT to the Linux receiver so it can close libusb cleanly.
            QProcess.execute("wsl.exe", [
                "-d", self._wsl_distro, "--", "pkill", "-INT", "-f", self._wsl_binary
            ])
        self.process.terminate()
        if not self.process.waitForFinished(1800):
            self.process.kill()

    def _read_stderr(self):
        self._stderr.extend(bytes(self.process.readAllStandardError()))
        while b"\n" in self._stderr:
            raw, _, rest = self._stderr.partition(b"\n")
            self._stderr = bytearray(rest)
            line = raw.decode("utf-8", "replace").strip()
            if not line:
                continue
            try:
                obj = json.loads(line)
                self._last_status = obj
                self._update_dimensions(obj)
                self.status.emit(obj)
            except json.JSONDecodeError:
                self.log.emit(line)

    def _update_dimensions(self, obj: dict):
        # The native status JSON reports watch_kind at the top level. The raw
        # stdout stream has no per-frame header, so dimensions must match that
        # decoder mode before bytes can safely be split into frames.
        if str(obj.get("mode", "")).lower() != "watch":
            return
        candidates = [obj.get("video"), obj.get("analog"), obj.get("hdz")]
        width, height = 0, 0
        for item in candidates:
            if not isinstance(item, dict):
                continue
            w = item.get("width") or item.get("video_width")
            h = item.get("height") or item.get("video_height")
            if w and h and 160 <= int(w) <= 4096 and 120 <= int(h) <= 2160:
                width, height = int(w), int(h)
                break
        kind = str(obj.get("watch_kind") or (obj.get("watch") or {}).get("kind") or "").lower()
        if not width and "analog" in kind:
            width, height = 720, 484
        elif not width and ("hdz" in kind or "hdzero" in kind):
            fmt = str(obj.get("hdz_format") or "").lower()
            if "540" in fmt:
                width, height = 720, 540
            else:
                width, height = 960, 720
        if width and height and (width, height) != (self._width, self._height):
            self._width, self._height = width, height
            self._stdout.clear()

    def _read_stdout(self):
        self._stdout.extend(bytes(self.process.readAllStandardOutput()))
        if not self._width or not self._height:
            # During a scan the receiver may not yet have selected a video mode.
            # Keep the raw pipe bounded until the first authoritative watch status.
            if len(self._stdout) > 32_000_000:
                self._stdout.clear()
            return
        size = self._width * self._height * 4
        if size <= 0 or size > 24_000_000:
            return
        while len(self._stdout) >= size:
            data = bytes(self._stdout[:size])
            del self._stdout[:size]
            self.frame.emit(data, self._width, self._height)

    def _finished(self, code, _exit_status):
        self.finished.emit(int(code))
