"""PySide6 desktop artifact for the Qrypt Quantum Hafez selector."""

from __future__ import annotations

import math
import os
import sys
from datetime import timezone

from dotenv import load_dotenv
from PySide6.QtCore import QElapsedTimer, QPointF, QRectF, QSize, Qt, QThread, QTimer, Signal
from PySide6.QtGui import (
    QCloseEvent,
    QColor,
    QFont,
    QGuiApplication,
    QLinearGradient,
    QPainter,
    QPainterPath,
    QPen,
    QPolygonF,
    QRadialGradient,
    QResizeEvent,
)
from PySide6.QtWidgets import (
    QApplication,
    QHBoxLayout,
    QLabel,
    QMainWindow,
    QMessageBox,
    QPushButton,
    QSizePolicy,
    QTextBrowser,
    QVBoxLayout,
    QWidget,
)

from .qrypt import QryptError, create_provider_from_env
from .selection import (
    ALGORITHM,
    DEFAULT_ITEM_COUNT,
    RANGE_MODULUS,
    EntropyProvider,
    SelectionError,
    SelectionRecord,
    select_uniform,
    validate_item_count,
)

GOLD = QColor("#d5b56d")
PALE_GOLD = QColor("#f0d993")
IVORY = QColor("#f1e8d4")
MUTED = QColor("#96a6a8")


def _font(size: int, serif: bool = False, weight: int = QFont.Weight.Normal) -> QFont:
    font = QFont("DejaVu Serif" if serif else "DejaVu Sans", size)
    font.setWeight(QFont.Weight(weight))
    return font


def _star_points(outer: float, inner: float, points: int = 8) -> QPolygonF:
    values: list[QPointF] = []
    for index in range(points * 2):
        angle = -math.pi / 2 + index * math.pi / points
        radius = outer if index % 2 == 0 else inner
        values.append(QPointF(math.cos(angle) * radius, math.sin(angle) * radius))
    return QPolygonF(values)


class ArtifactBackground(QWidget):
    """Original lapis, minakari floral geometry, and gilded corner painting."""

    def paintEvent(self, event) -> None:  # noqa: N802 - Qt API
        del event
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)
        width, height = self.width(), self.height()

        base = QLinearGradient(0, 0, width, height)
        base.setColorAt(0, QColor("#071e30"))
        base.setColorAt(0.48, QColor("#041521"))
        base.setColorAt(1, QColor("#061a2a"))
        painter.fillRect(self.rect(), base)

        painter.save()
        painter.setPen(QPen(QColor(200, 167, 93, 18), 0.7))
        painter.setBrush(QColor(42, 139, 141, 10))
        for y in range(-90, height + 180, 180):
            for x in range(-90, width + 180, 180):
                painter.save()
                painter.translate(x, y)
                painter.drawPolygon(_star_points(72, 42))
                painter.drawEllipse(QRectF(-28, -28, 56, 56))
                path = QPainterPath(QPointF(-90, 0))
                path.cubicTo(-65, 0, -52, -18, -52, -42)
                path.cubicTo(-52, -62, -68, -72, -82, -64)
                path.cubicTo(-96, -56, -90, -36, -76, -36)
                painter.drawPath(path)
                painter.restore()
        painter.restore()

        # Keep the center quiet and readable while retaining ornamental edges.
        haze = QRadialGradient(QPointF(width / 2, height * 0.43), max(width, height) * 0.64)
        haze.setColorAt(0, QColor(8, 38, 52, 238))
        haze.setColorAt(0.48, QColor(5, 24, 37, 150))
        haze.setColorAt(1, QColor(4, 20, 33, 0))
        painter.fillRect(self.rect(), haze)

        painter.save()
        painter.setPen(QPen(QColor(208, 175, 104, 70), 1))
        painter.setBrush(Qt.BrushStyle.NoBrush)
        painter.drawRect(QRectF(14, 14, width - 28, height - 28))
        painter.setPen(QPen(QColor(208, 175, 104, 22), 1))
        painter.drawRect(QRectF(19, 19, width - 38, height - 38))
        painter.restore()

        for x, y, rotation in (
            (24, 24, 0),
            (width - 24, 24, 90),
            (width - 24, height - 24, 180),
            (24, height - 24, 270),
        ):
            painter.save()
            painter.translate(x, y)
            painter.rotate(rotation)
            self._paint_corner(painter)
            painter.restore()
        painter.end()

    @staticmethod
    def _paint_corner(painter: QPainter) -> None:
        painter.setBrush(Qt.BrushStyle.NoBrush)
        painter.setPen(QPen(QColor(211, 181, 112, 72), 1))
        path = QPainterPath(QPointF(0, 300))
        path.lineTo(0, 0)
        path.lineTo(300, 0)
        painter.drawPath(path)
        painter.setPen(QPen(QColor(211, 181, 112, 35), 0.7))
        inner_frame = QPainterPath(QPointF(9, 286))
        inner_frame.lineTo(9, 9)
        inner_frame.lineTo(286, 9)
        painter.drawPath(inner_frame)

        painter.setPen(QPen(QColor(222, 190, 119, 82), 1.1))
        boteh = QPainterPath(QPointF(34, 176))
        boteh.cubicTo(80, 176, 102, 154, 102, 112)
        boteh.cubicTo(102, 76, 76, 56, 48, 68)
        boteh.cubicTo(20, 80, 26, 118, 52, 120)
        boteh.cubicTo(72, 122, 82, 106, 72, 94)
        painter.drawPath(boteh)
        mirrored = QPainterPath(QPointF(176, 34))
        mirrored.cubicTo(176, 80, 154, 102, 112, 102)
        mirrored.cubicTo(76, 102, 56, 76, 68, 48)
        mirrored.cubicTo(80, 20, 118, 26, 120, 52)
        mirrored.cubicTo(122, 72, 106, 82, 94, 72)
        painter.drawPath(mirrored)
        vine = QPainterPath(QPointF(102, 102))
        vine.cubicTo(150, 118, 174, 150, 174, 198)
        vine.cubicTo(174, 226, 158, 240, 142, 234)
        painter.drawPath(vine)
        painter.setPen(QPen(QColor(222, 190, 119, 60), 0.7))
        painter.drawEllipse(QRectF(28, 28, 12, 12))
        painter.drawEllipse(QRectF(96, 96, 12, 12))
        painter.setBrush(QColor(28, 116, 120, 150))
        painter.drawEllipse(QRectF(31, 31, 6, 6))
        painter.drawEllipse(QRectF(99, 99, 6, 6))


class MedallionWidget(QWidget):
    """Layered enamel-and-gold medallion with idle/loading/result states."""

    def __init__(self, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.state = "idle"
        self.value: int | None = None
        self._angle = 0
        self._reveal = 0.0
        self._spinner = QTimer(self)
        self._spinner.setInterval(45)
        self._spinner.timeout.connect(self._advance_spinner)
        self._reveal_clock = QElapsedTimer()
        self._reveal_timer = QTimer(self)
        self._reveal_timer.setInterval(16)
        self._reveal_timer.timeout.connect(self._advance_reveal)
        self.setMinimumSize(280, 280)
        self.setSizePolicy(QSizePolicy.Policy.Fixed, QSizePolicy.Policy.Fixed)
        self.setAccessibleName("Quantum selection medallion")

    def sizeHint(self) -> QSize:  # noqa: N802 - Qt API
        return QSize(380, 380)

    def set_state(self, state: str, value: int | None = None) -> None:
        self.state = state
        self.value = value
        self._spinner.stop()
        self._reveal_timer.stop()
        if state == "loading":
            self._spinner.start()
        elif state == "success" and value is not None:
            self._reveal = 0.0
            self._reveal_clock.start()
            self._reveal_timer.start()
        self.update()

    def _advance_spinner(self) -> None:
        self._angle = (self._angle + 7) % 360
        self.update()

    def _advance_reveal(self) -> None:
        progress = min(self._reveal_clock.elapsed() / 780, 1.0)
        self._reveal = 1 - (1 - progress) ** 3
        if progress >= 1:
            self._reveal_timer.stop()
        self.update()

    def paintEvent(self, event) -> None:  # noqa: N802 - Qt API
        del event
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)
        side = min(self.width(), self.height())
        painter.translate(self.width() / 2, self.height() / 2)
        painter.scale(side / 480, side / 480)

        gold = QLinearGradient(-180, -220, 180, 220)
        gold.setColorAt(0, QColor("#6f4818"))
        gold.setColorAt(0.25, QColor("#d5b56d"))
        gold.setColorAt(0.43, QColor("#f2dda0"))
        gold.setColorAt(0.62, QColor("#a67932"))
        gold.setColorAt(0.82, QColor("#e4c476"))
        gold.setColorAt(1, QColor("#80602c"))

        painter.setPen(QPen(QColor(240, 217, 154, 110), 0.8))
        painter.setBrush(gold)
        for index in range(16):
            painter.save()
            painter.rotate(index * 22.5)
            painter.drawEllipse(QRectF(-31, -232, 62, 94))
            painter.restore()

        painter.setBrush(gold)
        painter.setPen(QPen(PALE_GOLD, 1.2))
        painter.drawEllipse(QRectF(-207, -207, 414, 414))
        painter.setBrush(QColor("#071a2b"))
        painter.setPen(QPen(QColor("#6f4d1d"), 2))
        painter.drawEllipse(QRectF(-199, -199, 398, 398))
        dash = QPen(QColor(215, 183, 106, 150), 0.8)
        dash.setDashPattern([1, 5])
        painter.setPen(dash)
        painter.setBrush(Qt.BrushStyle.NoBrush)
        painter.drawEllipse(QRectF(-193, -193, 386, 386))

        petal = QPainterPath(QPointF(0, -198))
        petal.cubicTo(19, -178, 23, -152, 0, -124)
        petal.cubicTo(-23, -152, -19, -178, 0, -198)
        for index in range(16):
            painter.save()
            painter.rotate(index * 22.5)
            painter.setPen(QPen(QColor("#c7a55a"), 1))
            painter.setBrush(QColor("#104252") if index % 2 == 0 else QColor("#0b2d49"))
            painter.drawPath(petal)
            painter.setPen(QPen(QColor(217, 188, 114, 170), 0.65))
            painter.drawLine(QPointF(0, -187), QPointF(0, -137))
            painter.restore()

        painter.setPen(QPen(QColor("#d5b56d"), 1.2))
        painter.setBrush(gold)
        painter.drawEllipse(QRectF(-148, -148, 296, 296))
        enamel = QRadialGradient(QPointF(0, 0), 220)
        enamel.setFocalPoint(QPointF(-38, -48))
        enamel.setColorAt(0, QColor("#1b5b68"))
        enamel.setColorAt(0.38, QColor("#103e55"))
        enamel.setColorAt(0.75, QColor("#0a263f"))
        enamel.setColorAt(1, QColor("#051627"))
        painter.setBrush(enamel)
        painter.setPen(QPen(QColor("#604519"), 2))
        painter.drawEllipse(QRectF(-141, -141, 282, 282))
        painter.setBrush(Qt.BrushStyle.NoBrush)
        painter.setPen(QPen(QColor(214, 183, 107, 130), 0.8))
        painter.drawEllipse(QRectF(-133, -133, 266, 266))
        dash = QPen(QColor(214, 183, 107, 110), 1)
        dash.setDashPattern([1, 7])
        painter.setPen(dash)
        painter.drawEllipse(QRectF(-126, -126, 252, 252))
        painter.setPen(QPen(QColor(185, 149, 78, 38), 1))
        painter.drawPolygon(_star_points(112, 82))

        for x, y in ((0, -198), (198, 0), (0, 198), (-198, 0)):
            painter.setPen(QPen(PALE_GOLD, 1.2))
            painter.setBrush(QColor("#1c7a7d"))
            painter.drawEllipse(QRectF(x - 6, y - 6, 12, 12))

        if self.state == "success" and self.value is not None:
            self._paint_number(painter)
        elif self.state == "loading":
            self._paint_loading(painter)
        else:
            self._paint_idle(painter)
        painter.end()

    def _paint_idle(self, painter: QPainter) -> None:
        painter.save()
        painter.translate(0, -34)
        painter.setPen(QPen(GOLD, 1.4))
        painter.setBrush(QColor(213, 181, 109, 18))
        painter.drawPolygon(_star_points(34, 23))
        painter.drawEllipse(QRectF(-13, -13, 26, 26))
        painter.setBrush(GOLD)
        painter.drawEllipse(QRectF(-3, -3, 6, 6))
        painter.restore()

        error = self.state == "error"
        painter.setPen(QColor("#c7a65e"))
        painter.setFont(_font(8, weight=QFont.Weight.Medium))
        painter.drawText(QRectF(-135, 10, 270, 22), Qt.AlignmentFlag.AlignCenter, "SELECTION UNAVAILABLE" if error else "AWAITING ENTROPY")
        painter.setPen(IVORY)
        painter.setFont(_font(19, serif=True))
        painter.drawText(QRectF(-140, 34, 280, 38), Qt.AlignmentFlag.AlignCenter, "No number was drawn" if error else "Your number awaits")

    def _paint_loading(self, painter: QPainter) -> None:
        painter.save()
        painter.translate(0, -28)
        painter.rotate(self._angle)
        painter.setPen(QPen(QColor(213, 181, 109, 55), 1))
        painter.setBrush(Qt.BrushStyle.NoBrush)
        painter.drawEllipse(QRectF(-29, -29, 58, 58))
        painter.setPen(QPen(PALE_GOLD, 2))
        painter.drawArc(QRectF(-23, -23, 46, 46), 30 * 16, 245 * 16)
        painter.setBrush(GOLD)
        painter.setPen(Qt.PenStyle.NoPen)
        painter.drawEllipse(QRectF(-2, -31, 4, 4))
        painter.restore()
        painter.setPen(QColor("#c7a65e"))
        painter.setFont(_font(8, weight=QFont.Weight.Medium))
        painter.drawText(QRectF(-140, 18, 280, 22), Qt.AlignmentFlag.AlignCenter, "CONSULTING QRYPT")
        painter.setPen(IVORY)
        painter.setFont(_font(16, serif=True))
        painter.drawText(QRectF(-145, 42, 290, 34), Qt.AlignmentFlag.AlignCenter, "Requesting fresh entropy")

    def _paint_number(self, painter: QPainter) -> None:
        assert self.value is not None
        digits = len(str(self.value))
        size = 76 if digits <= 3 else max(18, min(52, 220 // digits))
        painter.save()
        painter.setOpacity(self._reveal)
        scale = 0.84 + 0.16 * self._reveal
        painter.scale(scale, scale)
        painter.setPen(QColor("#f0d58c"))
        painter.setFont(_font(size, serif=True, weight=QFont.Weight.DemiBold))
        painter.drawText(QRectF(-138, -78, 276, 156), Qt.AlignmentFlag.AlignCenter, str(self.value))
        painter.restore()


class SelectionWorker(QThread):
    succeeded = Signal(object)
    failed = Signal(str)

    def __init__(self, provider: EntropyProvider, item_count: int, parent=None) -> None:
        super().__init__(parent)
        self.provider = provider
        self.item_count = item_count

    def run(self) -> None:
        try:
            record = select_uniform(self.provider, self.item_count)
        except (QryptError, SelectionError) as exc:
            self.failed.emit(str(exc))
        except Exception:
            self.failed.emit("The selection could not be completed. No local random fallback was used; please try again.")
        else:
            self.succeeded.emit(record)


class HafezWindow(QMainWindow):
    def __init__(
        self,
        provider: EntropyProvider | None,
        item_count: int = DEFAULT_ITEM_COUNT,
        configuration_error: str = "",
    ) -> None:
        super().__init__()
        self.provider = provider
        self.item_count = item_count
        self.configuration_error = configuration_error
        self.record: SelectionRecord | None = None
        self.worker: SelectionWorker | None = None
        self.setWindowTitle("Qrypt · Quantum Hafez Number Selector")
        self.resize(1120, 860)
        self.setMinimumSize(780, 700)
        self._build_interface()

    def _build_interface(self) -> None:
        background = ArtifactBackground()
        background.setObjectName("artifact")
        self.setCentralWidget(background)
        outer = QVBoxLayout(background)
        outer.setContentsMargins(44, 22, 44, 18)
        outer.setSpacing(0)

        header = QHBoxLayout()
        brand = QVBoxLayout()
        brand_name = QLabel("QRYPT")
        brand_name.setFont(_font(25, serif=True, weight=QFont.Weight.DemiBold))
        brand_name.setStyleSheet("color: #ead7a4; letter-spacing: 4px;")
        brand_subtitle = QLabel("QUANTUM HAFEZ  ·  NUMBER SELECTOR")
        brand_subtitle.setFont(_font(8))
        brand_subtitle.setStyleSheet("color: #9a9b8d;")
        brand.addWidget(brand_name)
        brand.addWidget(brand_subtitle)
        header.addLayout(brand)
        header.addStretch(1)
        entropy = QLabel("128 BIT\nQUANTUM ENTROPY")
        entropy.setAlignment(Qt.AlignmentFlag.AlignRight)
        entropy.setFont(_font(10, serif=True))
        entropy.setStyleSheet("color: #d5b56d; line-height: 160%;")
        header.addWidget(entropy)
        outer.addLayout(header)
        outer.addSpacing(8)

        content = QVBoxLayout()
        content.setSpacing(5)
        content.setAlignment(Qt.AlignmentFlag.AlignCenter)
        persian = QLabel("حافظ")
        persian.setAlignment(Qt.AlignmentFlag.AlignCenter)
        persian.setFont(_font(23, serif=True))
        persian.setStyleSheet("color: #c9a85f;")
        title = QLabel("The Hafez Selection")
        title.setAlignment(Qt.AlignmentFlag.AlignCenter)
        title.setFont(_font(42, serif=True, weight=QFont.Weight.Medium))
        title.setStyleSheet("color: #f0e7d4;")
        subtitle = QLabel(f"One integer from 1 to {self.item_count}, drawn from quantum uncertainty.")
        subtitle.setAlignment(Qt.AlignmentFlag.AlignCenter)
        subtitle.setFont(_font(10))
        subtitle.setStyleSheet("color: #9eadae;")
        content.addWidget(persian)
        content.addWidget(title)
        content.addWidget(subtitle)
        content.addSpacing(4)

        self.medallion = MedallionWidget()
        content.addWidget(self.medallion, 0, Qt.AlignmentFlag.AlignCenter)
        content.addSpacing(4)

        self.primary_button = QPushButton("Request a number")
        self.primary_button.setObjectName("primaryAction")
        self.primary_button.setFixedSize(290, 54)
        self.primary_button.setCursor(Qt.CursorShape.PointingHandCursor)
        self.primary_button.setToolTip("Request fresh Qrypt entropy and perform unbiased rejection sampling")
        self.primary_button.clicked.connect(self.request_selection)
        content.addWidget(self.primary_button, 0, Qt.AlignmentFlag.AlignCenter)

        self.note = QLabel(f"Uniform across 1–{self.item_count}  ·  Fresh entropy every time")
        self.note.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.note.setFont(_font(8))
        self.note.setStyleSheet("color: #82969a;")
        content.addWidget(self.note)

        self.copy_button = QPushButton("Copy number")
        self.copy_button.setObjectName("copyAction")
        self.copy_button.setCursor(Qt.CursorShape.PointingHandCursor)
        self.copy_button.clicked.connect(self.copy_number)
        self.copy_button.hide()
        content.addWidget(self.copy_button, 0, Qt.AlignmentFlag.AlignCenter)

        self.error_label = QLabel()
        self.error_label.setObjectName("errorLabel")
        self.error_label.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.error_label.setWordWrap(True)
        self.error_label.setMaximumWidth(580)
        self.error_label.setFont(_font(10))
        self.error_label.hide()
        content.addWidget(self.error_label, 0, Qt.AlignmentFlag.AlignCenter)
        content.addSpacing(10)

        self.audit_button = QPushButton("Selection record   ·   Method & audit   ⌄")
        self.audit_button.setObjectName("auditButton")
        self.audit_button.setCheckable(True)
        self.audit_button.setMaximumWidth(620)
        self.audit_button.setMinimumHeight(50)
        self.audit_button.setCursor(Qt.CursorShape.PointingHandCursor)
        self.audit_button.toggled.connect(self.toggle_audit)
        content.addWidget(self.audit_button, 0, Qt.AlignmentFlag.AlignCenter)

        self.audit_browser = QTextBrowser()
        self.audit_browser.setObjectName("auditBrowser")
        self.audit_browser.setMaximumWidth(620)
        self.audit_browser.setMaximumHeight(230)
        self.audit_browser.setOpenExternalLinks(False)
        self.audit_browser.setFont(_font(9))
        self.audit_browser.hide()
        content.addWidget(self.audit_browser, 0, Qt.AlignmentFlag.AlignCenter)
        content.addStretch(1)
        outer.addLayout(content, 1)

        footer = QHBoxLayout()
        crafted = QLabel("LAPIS  ·  TURQUOISE  ·  GOLD")
        crafted.setFont(_font(7))
        crafted.setStyleSheet("color: #8e7a50;")
        assurance = QLabel("◇  NO LOCAL RANDOM FALLBACK")
        assurance.setFont(_font(7))
        assurance.setStyleSheet("color: #8e7a50;")
        footer.addWidget(crafted)
        footer.addStretch(1)
        footer.addWidget(assurance)
        outer.addLayout(footer)

        self.setStyleSheet(
            """
            QWidget#artifact { background: transparent; }
            QLabel { background: transparent; border: none; }
            QPushButton#primaryAction {
                color: #ecd48f; background: qlineargradient(x1:0,y1:0,x2:0,y2:1,stop:0 #144e58,stop:1 #072737);
                border: 1px solid #a98945; border-radius: 2px; font-size: 12px; font-weight: 500;
            }
            QPushButton#primaryAction:hover { background: qlineargradient(x1:0,y1:0,x2:0,y2:1,stop:0 #196169,stop:1 #093040); border-color: #e0c47c; }
            QPushButton#primaryAction:pressed { background: #082b3c; }
            QPushButton#primaryAction:disabled { color: #bda76f; background: #0a2b3a; }
            QPushButton#copyAction, QPushButton#auditButton {
                color: #c9ac69; background: rgba(3,16,27,180); border: 1px solid rgba(201,167,94,45);
                border-radius: 2px; padding: 8px 14px; font-size: 10px; text-align: left;
            }
            QPushButton#copyAction { background: transparent; border: none; text-align: center; }
            QPushButton#copyAction:hover, QPushButton#auditButton:hover { color: #f0d993; background: rgba(213,181,109,18); }
            QLabel#errorLabel { color: #e2c3ae; background: rgba(66,28,28,150); border: 1px solid rgba(190,126,94,80); padding: 10px 14px; }
            QTextBrowser { color: #ddd7c8; background: rgba(3,16,27,235); border: 1px solid rgba(201,167,94,55); padding: 12px; selection-background-color: #8a6b32; }
            QToolTip { color: #f1e8d4; background: #071a2b; border: 1px solid #a98945; padding: 5px; }
            """
        )
        self._update_medallion_size()

    def _update_medallion_size(self) -> None:
        side = max(280, min(390, int(self.height() * 0.43), int(self.width() * 0.42)))
        self.medallion.setFixedSize(side, side)

    def resizeEvent(self, event: QResizeEvent) -> None:  # noqa: N802 - Qt API
        super().resizeEvent(event)
        if hasattr(self, "medallion"):
            self._update_medallion_size()

    def request_selection(self) -> None:
        if self.worker is not None and self.worker.isRunning():
            return
        if self.provider is None:
            self._selection_failed(self.configuration_error or "Qrypt is not configured. No local fallback was used.")
            return

        self.record = None
        self.copy_button.hide()
        self.error_label.hide()
        self.medallion.set_state("loading")
        self.primary_button.setDisabled(True)
        self.primary_button.setText("Requesting entropy…")
        self.note.setText("A fresh Qrypt request is in progress")
        self.note.setStyleSheet("color: #82969a;")
        self.audit_button.setText("Selection record   ·   Request in progress   ⌄")
        if self.audit_button.isChecked():
            self.audit_browser.setPlainText("The record will appear only after Qrypt responds and a sample is accepted.\n\n" + ALGORITHM)

        self.worker = SelectionWorker(self.provider, self.item_count, self)
        self.worker.succeeded.connect(self._selection_succeeded)
        self.worker.failed.connect(self._selection_failed)
        self.worker.finished.connect(self._worker_finished)
        self.worker.start()

    def _selection_succeeded(self, record: SelectionRecord) -> None:
        self.record = record
        self.medallion.set_state("success", record.value)
        self.note.setText("Qrypt provider output  ·  No local random fallback")
        self.note.setStyleSheet("color: #8fb9ac;")
        self.copy_button.setText("Copy number")
        self.copy_button.show()
        self.error_label.hide()
        self.audit_button.setText("Selection record   ·   Qrypt output received   ⌄")
        if self.audit_button.isChecked():
            self.audit_browser.setPlainText(self._record_text(record))

    def _selection_failed(self, message: str) -> None:
        self.record = None
        self.primary_button.setDisabled(False)
        self.primary_button.setText("Retry selection")
        self.medallion.set_state("error")
        self.copy_button.hide()
        self.error_label.setText(message)
        self.error_label.show()
        self.note.setText("No number was selected  ·  You can safely retry")
        self.note.setStyleSheet("color: #b99b88;")
        self.audit_button.setText("Selection record   ·   No selection recorded   ⌄")
        if self.audit_button.isChecked():
            self.audit_browser.setPlainText("No selection was recorded. " + message + "\n\n" + ALGORITHM)

    def _worker_finished(self) -> None:
        self.primary_button.setDisabled(False)
        if self.record is not None:
            self.primary_button.setText("Select another number")
        else:
            self.primary_button.setText("Retry selection")
        if self.worker is not None:
            self.worker.deleteLater()
            self.worker = None

    def copy_number(self) -> None:
        if self.record is None:
            return
        QGuiApplication.clipboard().setText(str(self.record.value))
        self.copy_button.setText("Number copied")

    def toggle_audit(self, checked: bool) -> None:
        self.audit_browser.setVisible(checked)
        self.audit_button.setText(self.audit_button.text().replace("⌃", "⌄") if not checked else self.audit_button.text().replace("⌄", "⌃"))
        if not checked:
            return
        if self.record is not None:
            self.audit_browser.setPlainText(self._record_text(self.record))
        else:
            self.audit_browser.setPlainText(
                "No selection has been made in this session. The method below is used for every request.\n\n"
                f"Sampling algorithm\n{ALGORITHM}\n\n"
                f"Eligible outcomes\n1 through {self.item_count}\n\n"
                "Entropy input\n16 bytes · 128 bits per sample\n\n"
                "Fallback\nNone — local random values are never used"
            )

    def _record_text(self, record: SelectionRecord) -> str:
        requested = record.request_timestamp.astimezone(timezone.utc).isoformat().replace("+00:00", " UTC")
        completed = record.completed_timestamp.astimezone(timezone.utc).isoformat().replace("+00:00", " UTC")
        block_note = (
            "Hosted cloud EaaS delivers 1,024-byte blocks. Exactly the first 16 bytes "
            "of each fresh block were consumed; all remaining bytes were discarded."
            if record.interface_name == "Hosted cloud EaaS REST API"
            else "The appliance was asked for one exact 16-byte block per sample."
        )
        return (
            f"Entropy provider\n{record.provider_name}\n\n"
            f"Actual API interface\n{record.interface_name}\n\n"
            f"Request timestamp\n{requested}\n\nCompleted timestamp\n{completed}\n\n"
            f"Total bytes received\n{record.total_bytes_received:,} bytes\n\n"
            f"Bytes consumed\n{record.bytes_consumed} bytes\n\n"
            f"Remaining bytes discarded\n{record.bytes_discarded:,} bytes\n\n"
            f"Entropy input size\n{record.entropy_bits} bits · 16 bytes per sample\n\n"
            f"Eligible outcomes\n1 through {record.item_count}\n\n"
            f"Selected index (1-based)\n{record.value}\n\n"
            f"Rejected samples\n{record.rejection_count}\n\nQrypt requests\n{record.request_count}\n\n"
            f"Provider-generated output\n{'Yes — validated Qrypt response; no fallback' if record.genuine_provider_output else 'No'}\n\n"
            f"Sampling algorithm\n{record.algorithm}\n\n{block_note}\n\n"
            "A successful response confirms provider output and schema validity. It is not "
            "independent verification of the entropy source, and no statistical test is claimed "
            "for this individual sample."
        )

    def closeEvent(self, event: QCloseEvent) -> None:  # noqa: N802 - Qt API
        if self.worker is not None and self.worker.isRunning():
            self.worker.requestInterruption()
            if not self.worker.wait(15000):
                QMessageBox.information(self, "Request in progress", "Please wait for the Qrypt request to finish before closing.")
                event.ignore()
                return
        event.accept()


def main() -> int:
    load_dotenv()
    QGuiApplication.setHighDpiScaleFactorRoundingPolicy(Qt.HighDpiScaleFactorRoundingPolicy.PassThrough)
    app = QApplication(sys.argv)
    app.setApplicationName("Qrypt Quantum Hafez")
    app.setOrganizationName("Qrypt Hafez Atelier")
    app.setStyle("Fusion")

    try:
        raw_count = os.environ.get("QRYPT_ITEM_COUNT", str(DEFAULT_ITEM_COUNT))
        item_count = validate_item_count(int(raw_count))
    except (ValueError, SelectionError) as exc:
        QMessageBox.critical(None, "Invalid configuration", f"QRYPT_ITEM_COUNT is invalid: {exc}")
        return 2

    configuration_error = ""
    try:
        provider = create_provider_from_env()
    except QryptError as exc:
        provider = None
        configuration_error = str(exc)

    window = HafezWindow(provider, item_count, configuration_error)
    window.show()
    return app.exec()


if __name__ == "__main__":
    raise SystemExit(main())
