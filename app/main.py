from __future__ import annotations

import sys
from pathlib import Path

from PySide6.QtCore import Qt, QSettings, QSize
from PySide6.QtGui import QImage, QPixmap, QAction
from PySide6.QtWidgets import (
    QApplication, QMainWindow, QWidget, QFrame, QLabel, QPushButton, QComboBox,
    QDoubleSpinBox, QLineEdit, QFileDialog, QHBoxLayout, QVBoxLayout, QGridLayout,
    QStackedWidget, QStatusBar, QMessageBox, QToolButton, QSizePolicy
)
from backend import RadioBackend
from recording import VideoRecorder


APP_DIR = Path(__file__).resolve().parent.parent


STYLE = """
QMainWindow, QWidget { background:#0b1118; color:#e8eef5; font-family:'Segoe UI'; font-size:13px; }
QFrame#sidebar { background:#101923; border-right:1px solid #1d2b38; }
QFrame#panel { background:#111c27; border:1px solid #203242; border-radius:13px; }
QFrame#videoPanel { background:#05090d; border:1px solid #263746; border-radius:14px; }
QLabel#brand { font-size:22px; font-weight:800; letter-spacing:1px; color:#f4f8fc; }
QLabel#muted { color:#8093a5; }
QLabel#section { color:#8fa4b7; font-size:11px; font-weight:700; letter-spacing:1.4px; }
QLabel#metric { font-size:24px; font-weight:750; color:#f4f8fc; }
QLabel#metricSmall { font-size:17px; font-weight:700; color:#f4f8fc; }
QPushButton { background:#1a2a38; border:1px solid #2b4152; border-radius:9px; padding:10px 15px; color:#dce8f2; font-weight:600; }
QPushButton:hover { background:#22394b; border-color:#3d6078; }
QPushButton:pressed { background:#142431; }
QPushButton:disabled { color:#506171; background:#121c25; border-color:#1c2a35; }
QPushButton#primary { background:#00a88b; color:#041511; border:0; font-weight:800; }
QPushButton#primary:hover { background:#18c5a6; }
QPushButton#danger { background:#512b35; border-color:#75404c; color:#ffdce2; }
QPushButton#nav { text-align:left; background:transparent; border:0; padding:12px; color:#91a4b5; }
QPushButton#nav:checked { background:#173b3b; color:#67e6c9; border-left:3px solid #18c5a6; }
QComboBox, QDoubleSpinBox, QLineEdit { background:#0c151e; border:1px solid #2a3b49; border-radius:8px; padding:9px; color:#e8eef5; min-height:20px; }
QComboBox QAbstractItemView { background:#13202b; selection-background-color:#1b665d; }
QStatusBar { background:#0c141c; color:#8da1b3; border-top:1px solid #1d2b38; }
QToolButton { background:transparent; border:0; color:#8fa4b7; padding:6px; }
"""


def panel():
    box = QFrame()
    box.setObjectName("panel")
    return box


class MainWindow(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle("AnalogFPV")
        self.resize(1440, 900)
        self.setMinimumSize(1120, 720)
        self.settings = QSettings("AnalogFPV", "Desktop")
        self.backend = RadioBackend(self)
        self.recorder = VideoRecorder(self)
        self.recorder.started.connect(self._recording_started)
        self.recorder.finished.connect(self._recording_finished)
        self.recorder.error.connect(self.show_error)
        self.current_frame_size = None
        self.backend.status.connect(self.on_status)
        self.backend.frame.connect(self.on_frame)
        self.backend.log.connect(self.add_log)
        self.backend.error.connect(self.show_error)
        self.backend.finished.connect(self.on_finished)
        self.last_status = {}
        self._build()
        self._restore()

    def _build(self):
        root = QWidget()
        outer = QHBoxLayout(root)
        outer.setContentsMargins(0, 0, 0, 0)
        outer.setSpacing(0)

        side = QFrame()
        side.setObjectName("sidebar")
        side.setFixedWidth(218)
        sv = QVBoxLayout(side)
        sv.setContentsMargins(18, 24, 18, 20)
        sv.setSpacing(9)
        brand = QLabel("ANALOG<span>FPV</span>")
        brand.setObjectName("brand")
        brand.setText("ANALOGFPV")
        sv.addWidget(brand)
        sub = QLabel("VIDEO RECEIVER")
        sub.setObjectName("muted")
        sv.addWidget(sub)
        sv.addSpacing(26)
        nav_label = QLabel("  ОБЗОР")
        nav_label.setStyleSheet("background:#173b3b;color:#67e6c9;border-left:3px solid #18c5a6;border-radius:7px;padding:12px;font-weight:700;")
        sv.addWidget(nav_label)
        sv.addSpacing(14)
        sv.addWidget(QLabel("ПРИЁМНИК"))
        sv.addWidget(QLabel("•  Analog 5.8 GHz"))
        sv.addWidget(QLabel("•  HDZero"))
        sv.addSpacing(14)
        sv.addWidget(QLabel("УПРАВЛЕНИЕ"))
        sv.addWidget(QLabel("•  Сканирование"))
        sv.addWidget(QLabel("•  Ручная настройка"))
        sv.addStretch()
        self.device_badge = QLabel("●  ПРИЁМНИК НЕ ПОДКЛЮЧЁН")
        self.device_badge.setObjectName("muted")
        self.device_badge.setWordWrap(True)
        sv.addWidget(self.device_badge)
        version = QLabel("DESKTOP  ·  WINDOWS")
        version.setObjectName("muted")
        sv.addWidget(version)
        outer.addWidget(side)

        content = QWidget()
        cv = QVBoxLayout(content)
        cv.setContentsMargins(28, 22, 28, 20)
        cv.setSpacing(18)
        top = QHBoxLayout()
        title_col = QVBoxLayout()
        title = QLabel("Монитор приёма")
        title.setStyleSheet("font-size:26px;font-weight:800;")
        title_col.addWidget(title)
        hint = QLabel("Аналоговое видео 5.8 GHz и HDZero")
        hint.setObjectName("muted")
        title_col.addWidget(hint)
        top.addLayout(title_col)
        top.addStretch()
        self.live = QLabel("●  OFFLINE")
        self.live.setStyleSheet("color:#e3a45e;font-weight:800;letter-spacing:1px;padding:8px 12px;background:#2a2118;border-radius:8px;")
        top.addWidget(self.live, 0, Qt.AlignmentFlag.AlignVCenter)
        cv.addLayout(top)

        metrics = QGridLayout()
        metrics.setSpacing(12)
        self.metric_widgets = {}
        for i, (key, name, val) in enumerate([
            ("freq", "ЧАСТОТА", "—"), ("signal", "СИГНАЛ", "—"),
            ("fps", "КАДРЫ / СЕК", "—"), ("latency", "ЗАДЕРЖКА", "—")
        ]):
            p = panel()
            l = QVBoxLayout(p)
            l.setContentsMargins(16, 12, 16, 12)
            cap = QLabel(name); cap.setObjectName("section")
            value = QLabel(val); value.setObjectName("metric")
            l.addWidget(cap); l.addWidget(value)
            metrics.addWidget(p, 0, i)
            self.metric_widgets[key] = value
        cv.addLayout(metrics)

        mid = QHBoxLayout()
        mid.setSpacing(14)
        video = QFrame(); video.setObjectName("videoPanel")
        vv = QVBoxLayout(video); vv.setContentsMargins(12, 12, 12, 12)
        self.video = QLabel("ANALOGFPV\n\nОжидание видеопотока")
        self.video.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.video.setStyleSheet("color:#536777;font-size:15px;font-weight:700;")
        self.video.setMinimumSize(620, 390)
        self.video.setSizePolicy(QSizePolicy.Policy.Expanding, QSizePolicy.Policy.Expanding)
        vv.addWidget(self.video)
        mid.addWidget(video, 3)

        control = panel()
        control.setMinimumWidth(280)
        control.setMaximumWidth(340)
        ctl = QVBoxLayout(control); ctl.setContentsMargins(18, 18, 18, 18); ctl.setSpacing(12)
        cap = QLabel("УПРАВЛЕНИЕ"); cap.setObjectName("section"); ctl.addWidget(cap)
        ctl.addWidget(QLabel("Система"))
        self.system = QComboBox()
        self.system.addItem("Analog 5.8 GHz", "analog")
        self.system.addItem("HDZero", "hdz")
        self.system.addItem("Обе системы", "both")
        ctl.addWidget(self.system)
        ctl.addWidget(QLabel("Частота, MHz"))
        self.frequency = QDoubleSpinBox(); self.frequency.setRange(5000, 6000); self.frequency.setDecimals(3); self.frequency.setValue(5769); self.frequency.setSingleStep(1)
        ctl.addWidget(self.frequency)
        ctl.addWidget(QLabel("Антенны"))
        self.antennas = QComboBox()
        self.antennas.addItem("Антенна A", "1")
        self.antennas.addItem("Объединение A+B", "2")
        self.antennas.addItem("Лучшая антенна", "best")
        ctl.addWidget(self.antennas)
        ctl.addWidget(QLabel("Усиление"))
        self.gain = QComboBox(); self.gain.addItem("Авто", "auto")
        for v in (10, 20, 30, 40, 50):
            self.gain.addItem(f"{v} dB", str(v))
        ctl.addWidget(self.gain)
        self.scan_btn = QPushButton("⌕   Сканировать эфир"); self.scan_btn.setObjectName("primary")
        self.scan_btn.clicked.connect(self.start_scan); ctl.addWidget(self.scan_btn)
        self.tune_btn = QPushButton("▶   Принимать частоту"); self.tune_btn.clicked.connect(self.start_tune); ctl.addWidget(self.tune_btn)
        self.stop_btn = QPushButton("■   Остановить"); self.stop_btn.setObjectName("danger"); self.stop_btn.setEnabled(False); self.stop_btn.clicked.connect(self.stop)
        ctl.addWidget(self.stop_btn)
        ctl.addStretch()
        self.backend_path = QLineEdit()
        self.backend_path.setPlaceholderText("kp_live.exe или wsl://Ubuntu/home/user/.../kp_live")
        ctl.addWidget(QLabel("Радиобэкенд"))
        pathrow = QHBoxLayout(); pathrow.addWidget(self.backend_path)
        browse = QPushButton("…"); browse.setFixedWidth(42); browse.clicked.connect(self.choose_backend); pathrow.addWidget(browse)
        ctl.addLayout(pathrow)
        mid.addWidget(control, 1)
        cv.addLayout(mid, 1)

        bottom = QHBoxLayout()
        self.pilot_panel = panel()
        pl = QVBoxLayout(self.pilot_panel); pl.setContentsMargins(16, 12, 16, 12)
        ptitle = QLabel("НАЙДЕННЫЕ ПЕРЕДАТЧИКИ"); ptitle.setObjectName("section"); pl.addWidget(ptitle)
        self.pilots = QLabel("Запусти сканирование, чтобы найти активные видеопередатчики.")
        self.pilots.setObjectName("muted"); self.pilots.setWordWrap(True); pl.addWidget(self.pilots)
        bottom.addWidget(self.pilot_panel, 2)
        self.log_panel = panel()
        ll = QVBoxLayout(self.log_panel); ll.setContentsMargins(16, 12, 16, 12)
        ltitle = QLabel("СОСТОЯНИЕ СИСТЕМЫ"); ltitle.setObjectName("section"); ll.addWidget(ltitle)
        self.log_label = QLabel("Ожидание запуска радиобэкенда…")
        self.log_label.setObjectName("muted"); self.log_label.setWordWrap(True); ll.addWidget(self.log_label)
        bottom.addWidget(self.log_panel, 1)
        cv.addLayout(bottom)
        outer.addWidget(content, 1)
        self.setCentralWidget(root)
        self.setStatusBar(QStatusBar())
        self.statusBar().showMessage("Готово · Радиобэкенд не запущен")

        menu = self.menuBar().addMenu("Файл")
        choose = QAction("Выбрать радиобэкенд…", self); choose.triggered.connect(self.choose_backend); menu.addAction(choose)
        exit_action = QAction("Выход", self); exit_action.triggered.connect(self.close); menu.addAction(exit_action)

    def _restore(self):
        self.backend_path.setText(self.settings.value("backend", ""))
        self.frequency.setValue(float(self.settings.value("frequency", 5769)))
        self.antennas.setCurrentIndex(max(0, self.antennas.findData(self.settings.value("antennas", "1"))))
        self.gain.setCurrentIndex(max(0, self.gain.findData(self.settings.value("gain", "auto"))))

    def choose_backend(self):
        path, _ = QFileDialog.getOpenFileName(self, "Выбрать Windows радиобэкенд", "", "Executable (kp_live.exe);;All files (*)")
        if path:
            self.backend_path.setText(path)
            self.settings.setValue("backend", path)

    def _params(self):
        return self.backend_path.text().strip(), self.system.currentData(), self.antennas.currentData(), self.gain.currentData()

    def start_scan(self):
        exe, system, antennas, gain = self._params()
        self._start(exe, "scan", system, antennas, gain)

    def start_tune(self):
        exe, system, antennas, gain = self._params()
        if system == "both":
            QMessageBox.information(self, "Выбор системы", "Для ручной настройки выбери Analog или HDZero.")
            return
        self._start(exe, "watch", system, antennas, gain)

    def _start(self, exe, mode, system, antennas, gain):
        if not exe:
            QMessageBox.warning(self, "Радиобэкенд не настроен",
                "Укажи путь к собранному kp_live.exe. Интерфейс не будет имитировать наличие приёмника.")
            return
        self.settings.setValue("backend", exe)
        self.settings.setValue("frequency", self.frequency.value())
        self.settings.setValue("antennas", antennas)
        self.settings.setValue("gain", gain)
        self.video.setText("ПОДКЛЮЧЕНИЕ К USB-ПРИЁМНИКУ…")
        if not self.backend.start(exe, mode, self.frequency.value(), system, antennas, gain):
            self.scan_btn.setEnabled(True); self.tune_btn.setEnabled(True); self.stop_btn.setEnabled(False)
            self.live.setText("●  OFFLINE")
            return
        self.scan_btn.setEnabled(False); self.tune_btn.setEnabled(False); self.stop_btn.setEnabled(True)
        self.live.setText("●  CONNECTING")
        self.statusBar().showMessage("Запуск радиобэкенда…")

    def stop(self):
        self.backend.stop()

    def on_status(self, data):
        self.last_status = data
        opened = data.get("open", False)
        mode = str(data.get("mode", "idle")).upper()
        watch = data.get("watch") or {}
        if not opened:
            live_text, live_color = "●  OFFLINE", "#e3a45e"
        elif mode == "SCAN":
            live_text, live_color = "●  SCANNING", "#67c9ef"
        elif mode == "WATCH" and watch.get("locked"):
            live_text, live_color = "●  VIDEO LOCK", "#62e5bd"
        elif mode == "WATCH":
            live_text, live_color = "●  SEARCHING", "#e3c36e"
        else:
            live_text, live_color = "●  CONNECTED", "#62e5bd"
        self.live.setText(live_text)
        self.live.setStyleSheet(f"color:{live_color};font-weight:800;padding:8px 12px;background:#172c31;border-radius:8px;")
        self.device_badge.setText("●  USB-ПРИЁМНИК ОБНАРУЖЕН" if opened else "●  НЕТ СВЯЗИ С ПРИЁМНИКОМ")
        self.metric_widgets["freq"].setText(f'{watch.get("mhz", data.get("watch_hz", 0)/1e6):.3f} MHz' if watch else "—")
        bars = watch.get("bars")
        self.metric_widgets["signal"].setText(f"{bars}/4" if bars is not None else "—")
        self.metric_widgets["fps"].setText(f'{watch.get("fps", 0):.1f}' if watch else "—")
        self.metric_widgets["latency"].setText(f'{watch.get("latency_ms", 0):.1f} ms' if watch else "—")
        self.log_label.setText(f"Режим: {mode} · Чип: {data.get('chip') or '—'}\nUSB 3: {'да' if data.get('usb3') else 'нет'} · Потери: {data.get('dropped', 0)} · Перезапуски: {data.get('restarts', 0)}")
        pilots = data.get("pilots") or []
        if pilots:
            self.pilots.setText("\n".join(f'{p.get("kind","").upper():5}  {p.get("mhz",0):.3f} MHz   {p.get("name") or p.get("std") or "Video"}   сигнал {p.get("bars",0)}/4' for p in pilots[:12]))
        elif mode == "SCAN":
            self.pilots.setText(f'Сканирование… {data.get("scan_step", 0)} / {data.get("scan_steps", 0)}')

    def toggle_recording(self):
        if self.recorder.recording:
            self.recorder.stop()
            self.record_btn.setEnabled(False)
            self.record_btn.setText("Завершение MP4…")
            return
        if not self.current_frame_size:
            QMessageBox.information(self, "Нет видеопотока", "Сначала запусти приём видео, затем начни запись.")
            return
        path, _ = QFileDialog.getSaveFileName(
            self, "Сохранить FPV-видео", str(Path.home() / "Videos" / "AnalogFPV.mp4"),
            "Видео MP4 (*.mp4)"
        )
        if not path:
            return
        if not path.lower().endswith(".mp4"):
            path += ".mp4"
        width, height = self.current_frame_size
        self.recorder.start(path, width, height, 30)

    def _recording_started(self, path):
        self.record_btn.setText("■   Остановить запись")
        self.record_btn.setEnabled(True)
        self.statusBar().showMessage(f"Идёт запись FPV-видео: {path}")

    def _recording_finished(self, path, code):
        self.record_btn.setText("●   Запись MP4")
        self.record_btn.setEnabled(bool(self.current_frame_size))
        if code == 0:
            self.statusBar().showMessage(f"Видео сохранено: {path}", 10000)
        else:
            self.statusBar().showMessage(f"Ошибка записи MP4 (код {code})", 10000)

    def on_frame(self, raw, width, height):
        self.current_frame_size = (width, height)
        self.record_btn.setEnabled(True)
        if self.recorder.recording:
            self.recorder.write_frame(raw)
        image = QImage(raw, width, height, width * 4, QImage.Format.Format_RGBX8888).copy()
        pix = QPixmap.fromImage(image)
        self.video.setPixmap(pix.scaled(self.video.size(), Qt.AspectRatioMode.KeepAspectRatio, Qt.TransformationMode.SmoothTransformation))

    def add_log(self, line):
        self.log_label.setText(line[:240])

    def show_error(self, message):
        self.statusBar().showMessage(f"Ошибка: {message}", 10000)
        self.log_label.setText(message[:300])

    def on_finished(self, code):
        self.scan_btn.setEnabled(True); self.tune_btn.setEnabled(True); self.stop_btn.setEnabled(False)
        self.live.setText("●  OFFLINE")
        self.device_badge.setText("●  ПРИЁМНИК ОТКЛЮЧЁН")
        self.statusBar().showMessage(f"Радиобэкенд завершён · код {code}")

    def resizeEvent(self, event):
        super().resizeEvent(event)
        pix = self.video.pixmap()
        if pix and not pix.isNull():
            self.video.setPixmap(pix.scaled(self.video.size(), Qt.AspectRatioMode.KeepAspectRatio, Qt.TransformationMode.SmoothTransformation))

    def closeEvent(self, event):
        if self.recorder.recording:
            self.recorder.stop()
            self.recorder.process.waitForFinished(5000)
        self.backend.stop()
        self.settings.setValue("backend", self.backend_path.text())
        super().closeEvent(event)


def main():
    app = QApplication(sys.argv)
    app.setApplicationName("AnalogFPV")
    app.setOrganizationName("AnalogFPV")
    app.setStyleSheet(STYLE)
    window = MainWindow()
    window.show()
    return app.exec()


if __name__ == "__main__":
    raise SystemExit(main())
