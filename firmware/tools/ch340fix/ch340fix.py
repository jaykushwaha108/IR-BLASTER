# Workaround for CH340 USB-serial adapters whose Windows driver rejects a port
# setup with error 31 ("A device attached to the system is not functioning")
# unless the baud rate changes to or from 9600. When that error appears, the
# setup is repeated by way of a different baud rate, which the driver accepts.
#
# Loaded automatically for uploads (sitecustomize.py, via tools/ch340fix.py
# in platformio.ini) and for the serial monitor (monitor/filter_ch340fix.py).
# Harmless with adapters that do not have the problem. Delete these files
# once the adapter or its driver has been replaced.
import ctypes
import sys


def install():
    if sys.platform != "win32":
        return
    try:
        from serial import win32
    except Exception:
        return
    real = win32.SetCommState
    if getattr(real, "_ch340fix", False):
        return

    real_close = win32.CloseHandle
    applied = {}  # port handle -> settings last accepted by the driver

    def key(handle):
        return getattr(handle, "value", handle)

    def SetCommState(handle, dcb_ref):
        dcb = getattr(dcb_ref, "_obj", None)
        snap = bytes(dcb) if dcb is not None else None
        if real(handle, dcb_ref):
            applied[key(handle)] = snap
            return True
        if ctypes.GetLastError() != 31 or dcb is None:
            return False
        # pyserial re-sends the unchanged settings whenever a timeout is
        # altered (esptool does that all through an upload): nothing to do.
        if applied.get(key(handle)) == snap:
            return True
        wanted = dcb.BaudRate
        dcb.BaudRate = 115200 if wanted == 9600 else 9600
        real(handle, dcb_ref)
        dcb.BaudRate = wanted
        ok = real(handle, dcb_ref)
        if ok:
            applied[key(handle)] = snap
        return ok

    def CloseHandle(handle):
        applied.pop(key(handle), None)
        return real_close(handle)

    SetCommState._ch340fix = True
    win32.SetCommState = SetCommState
    win32.CloseHandle = CloseHandle


install()
