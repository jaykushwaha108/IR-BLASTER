# PlatformIO extra script: makes esptool load the CH340 workaround in
# tools/ch340fix/ (see the comment in tools/ch340fix/ch340fix.py).
import os

Import("env")  # noqa: F821

env.PrependENVPath("PYTHONPATH", os.path.join(env.subst("$PROJECT_DIR"), "tools", "ch340fix"))  # noqa: F821
