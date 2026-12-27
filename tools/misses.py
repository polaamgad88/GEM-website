"""Generate a short-lived list of unavailable primary images. Use fresh evidence only."""

import json
import sys
from pathlib import Path

checks = list((Path(sys.argv[1]) / "checks").glob("*.json"))
codes = sorted(f.stem for f in checks if json.loads(f.read_text()).get("wrapped404"))
until = int(min(f.stat().st_mtime for f in checks) + 7 * 86400) * 1000
print(
    "const photoMisses = {until: %d, codes:new Set(%s)};" % (until, json.dumps(codes))
)
