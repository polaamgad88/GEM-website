"""Read-only audit. Keep the checkpoint directory outside the published tree."""

import argparse
import concurrent.futures
import json
import os
from pathlib import Path
import re
import ssl
import threading
import time
from urllib.parse import quote

import requests

BASE = "https://order-app.gemegypt.net/api"
state = threading.local()
pause = threading.Event()


def read(url, image=False):
    if not hasattr(state, "client"):
        state.client = requests.Session()
    headers = {"Range": "bytes=0-31"} if image else {"X-API-Key": token}
    for attempt in range(3):
        if pause.is_set():
            raise RuntimeError("Audit paused by service")
        try:
            with state.client.get(
                BASE + url,
                headers=headers,
                timeout=16,
                verify=ssl.get_default_verify_paths().cafile or True,
                allow_redirects=False,
                stream=True,
            ) as res:
                if res.status_code in (429, 503):
                    pause.set()
                    raise RuntimeError("Back off and resume later")
                if res.status_code in (502, 504) and attempt < 2:
                    time.sleep(2**attempt)
                    continue
                if not image:
                    return (
                        res.json()
                        if res.status_code == 200
                        else {"http_error": res.status_code}
                    )
                mime = res.headers.get("Content-Type", "").split(";")[0].lower()
                chunk = next(
                    res.iter_content(512 if res.status_code >= 400 else 32), b""
                )
                fmt = (
                    "jpeg"
                    if chunk.startswith(b"\xff\xd8\xff")
                    else (
                        "png"
                        if chunk.startswith(b"\x89PNG\r\n\x1a\n")
                        else (
                            "webp"
                            if chunk[:4] == b"RIFF" and chunk[8:12] == b"WEBP"
                            else ""
                        )
                    )
                )
                return dict(
                    status=res.status_code,
                    mime=mime,
                    signature=fmt,
                    wrapped404=b"404 Not Found" in chunk,
                    size=res.headers.get("Content-Range", "").split("/")[-1],
                )
        except (requests.RequestException, ValueError) as exc:
            if attempt == 2:
                return {"network_error": type(exc).__name__}
            time.sleep(2**attempt)


def save(job):
    path, url, image = job
    if path.exists():
        return
    data = read(url, image)
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    temp.replace(path)


def scan(jobs, workers):
    jobs = [j for j in jobs if not j[0].exists()]
    with concurrent.futures.ThreadPoolExecutor(workers) as pool:
        for i, _ in enumerate(pool.map(save, jobs)):
            if i % 100 == 0:
                print(i + 1, "/", len(jobs), flush=True)


def catalog():
    pages = args.output / "pages"

    def job(n):
        return (
            pages / f"{n}.json",
            f"/shop?page={n}&per_page=100&sort=alpha_asc",
            False,
        )

    save(job(1))
    first = json.loads(job(1)[0].read_text())
    count = first["pagination"]["total_pages"]
    scan([job(n) for n in range(2, count + 1)], min(3, args.jobs))
    rows = []
    for n in range(1, count + 1):
        data = json.loads(job(n)[0].read_text())
        assert (
            data["pagination"]["page"] == n
            and data["pagination"]["total"] == first["pagination"]["total"]
        )
        rows.extend(data["data"])
    assert len(rows) == first["pagination"]["total"]
    return rows


def inspect(rows):
    rows.sort(key=lambda r: r.get("category") != "Vitamins")
    jobs = []
    for row in rows:
        code = str(row.get("bar_code") or "").strip()
        if re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9._ -]{0,99}", code):
            jobs.append(
                (
                    args.output / "checks" / f"{code}.json",
                    f"/images/{quote(code)}.jpg",
                    True,
                )
            )
    scan(list(dict.fromkeys(jobs)), args.jobs)
    if args.details:
        scan(
            [
                (args.output / "details" / f"{i}.json", f"/product/{i}", False)
                for i in dict.fromkeys(str(r.get("product_id")) for r in rows)
                if re.fullmatch("[1-9][0-9]*", i)
            ],
            args.jobs,
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--jobs", type=int, choices=range(1, 9), default=3)
    parser.add_argument("--details", action="store_true")
    args = parser.parse_args()
    token = os.environ["GEM_CATALOG_KEY"]
    for directory in ("pages", "checks", "details"):
        (args.output / directory).mkdir(exist_ok=True, parents=True)
    inspect(catalog())
