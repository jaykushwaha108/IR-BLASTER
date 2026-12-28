# PlatformIO loads every monitor/filter_*.py before it opens the serial port,
# which is used here to load the CH340 workaround for the serial monitor.
# See tools/ch340fix/ch340fix.py. The filter itself changes nothing.
import os
import sys

from platformio.public import DeviceMonitorFilterBase

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools", "ch340fix"))
try:
    import ch340fix  # noqa: F401
except Exception:
    pass


class Ch340Fix(DeviceMonitorFilterBase):
    NAME = "ch340fix"

    def rx(self, text):
        return text

    def tx(self, text):
        return text
