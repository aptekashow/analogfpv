from __future__ import annotations

from pathlib import Path

from PySide6.QtCore import QObject, QProcess, Signal


class VideoRecorder(QObject):
    """Records the decoded RGBX frames supplied by the radio backend to MP4."""

    started = Signal(str)
    finished = Signal(str, int)
    error = Signal(str)

    def __init__(self, parent=None):
        super().__init__(parent)
        self.process = QProcess(self)
        self.process.setProcessChannelMode(QProcess.ProcessChannelMode.SeparateChannels)
        self.process.started.connect(self._started)
        self.process.errorOccurred.connect(self._process_error)
        self.process.finished.connect(self._finished)
        self.path = ""
        self._starting = False

    @property
    def recording(self) -> bool:
        return self.process.state() != QProcess.ProcessState.NotRunning

    def start(self, path: str, width: int, height: int, fps: int = 30):
        if self.recording:
            return
        try:
            import imageio_ffmpeg
            ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
        except Exception as exc:
            self.error.emit(f"Не удалось найти FFmpeg для записи MP4: {exc}")
            return
        output = Path(path).expanduser()
        output.parent.mkdir(parents=True, exist_ok=True)
        self.path = str(output)
        args = [
            "-hide_banner", "-loglevel", "error", "-y",
            "-f", "rawvideo", "-pixel_format", "rgb0",
            "-video_size", f"{width}x{height}", "-framerate", str(fps),
            "-i", "pipe:0", "-an", "-c:v", "mpeg4", "-q:v", "3",
            "-pix_fmt", "yuv420p", "-movflags", "+faststart", self.path,
        ]
        self._starting = True
        self.process.start(ffmpeg, args)

    def write_frame(self, frame: bytes):
        if self.process.state() != QProcess.ProcessState.Running:
            return
        # Avoid unbounded memory growth if the encoder cannot keep up.
        if self.process.bytesToWrite() > 64 * 1024 * 1024:
            return
        self.process.write(frame)

    def stop(self):
        if self.process.state() == QProcess.ProcessState.Running:
            self.process.closeWriteChannel()

    def _started(self):
        self._starting = False
        self.started.emit(self.path)

    def _process_error(self, _error):
        if self._starting:
            self._starting = False
            self.error.emit(f"Не удалось запустить FFmpeg: {self.process.errorString()}")

    def _finished(self, code, _status):
        self.finished.emit(self.path, int(code))
