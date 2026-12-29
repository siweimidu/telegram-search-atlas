#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Daily Telegram search-bot monthly-active updater.

Reads data/bots.json, visits each public t.me page, reads the visible
"monthly users" line, preserves the last known number when a page has no
line or a request fails, and appends the day's observation to history.
"""
from __future__ import annotations

import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
BOTS = DATA / "bots.json"
STATS = DATA / "stats.json"
HISTORY = DATA / "history.json"
CST = timezone(timedelta(hours=8))
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125 Safari/537.36"
MONTHLY_RE = re.compile(r"([\d][\d\s,.]*)\s+monthly users", re.I)


def load(path: Path, default):
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:  # corrupt file: keep the run alive, rebuild default
        print(f"warn: could not read {path.name}: {exc}", file=sys.stderr)
        return default


def fetch_page(username: str) -> tuple[str | None, str | None]:
    """Return (html, error_text). Three short tries per bot."""
    url = f"https://t.me/{urllib.parse.quote(username)}"
    last_error = None
    for attempt in range(3):
        try:
            req = urllib.request.Request(
                url,
                headers={
                    "User-Agent": UA,
                    "Accept": "text/html,application/xhtml+xml",
                    "Accept-Language": "en-US,en;q=0.8",
                    "Cache-Control": "no-cache",
                },
            )
            with urllib.request.urlopen(req, timeout=20) as resp:
                return resp.read().decode("utf-8", "replace"), None
        except Exception as exc:  # network flake, 429, timeout
            last_error = f"{type(exc).__name__}: {exc}"
            if attempt < 2:
                time.sleep(1.4 * (attempt + 1))
    return None, last_error


def parse_monthly(html_text: str) -> int | None:
    m = MONTHLY_RE.search(html_text)
    if not m:
        # Be tolerant of markup inserted between the number and the label.
        plain = re.sub(r"<[^>]+>", " ", html_text)
        plain = re.sub(r"\s+", " ", plain)
        m = MONTHLY_RE.search(plain)
    if not m:
        return None
    digits = re.sub(r"\D", "", m.group(1))
    return int(digits) if digits else None


def main() -> int:
    bots_doc = load(BOTS, {})
    sites = bots_doc.get("sites") or []
    if not sites:
        print("error: data/bots.json has no sites", file=sys.stderr)
        return 1

    old_stats = load(STATS, {})
    old_items = old_stats.get("items") or {}
    history = load(HISTORY, {"days": []})
    days = history.get("days") or []

    now = datetime.now(CST)
    today = now.strftime("%Y-%m-%d")
    updated_at = now.isoformat(timespec="seconds")

    new_items: dict[str, dict] = {}
    ok = no_data = failed = 0
    observed: dict[str, int | None] = {}

    for i, site in enumerate(sites, 1):
        slug = site["slug"]
        username = str(site.get("tg_username") or "").strip().lstrip("@")
        prev_item = old_items.get(slug) or {}
        prev_value = prev_item.get("monthly_users")
        html_text, error = fetch_page(username) if username else (None, "missing username")
        value = parse_monthly(html_text) if html_text else None
        if value is not None:
            status = "ok"
            cached = value
            last_success = today
            ok += 1
            print(f"[{i:02d}/{len(sites)}] {site['name']} @{username}: {value:,}")
        elif html_text and error is None:
            status = "unavailable"
            cached = prev_value if prev_value is not None else None
            last_success = prev_item.get("last_success")
            no_data += 1
            print(f"[{i:02d}/{len(sites)}] {site['name']} @{username}: no monthly users line")
        else:
            status = "error"
            cached = prev_value if prev_value is not None else None
            last_success = prev_item.get("last_success")
            failed += 1
            print(f"[{i:02d}/{len(sites)}] {site['name']} @{username}: ERROR {error}")

        delta = None
        if value is not None and prev_value is not None:
            delta = value - prev_value
        elif value is not None and prev_value is None:
            delta = None

        new_items[slug] = {
            "monthly_users": cached,
            "approx_wan": round(cached / 10000) if cached is not None else None,
            "previous": prev_value,
            "delta": delta,
            "status": status,
            "last_success": last_success,
        }
        observed[slug] = cached

    # Replace today's row if the workflow is manually re-run on the same date.
    day_row = {"date": today, "values": observed}
    replaced = False
    for i, d in enumerate(days):
        if d.get("date") == today:
            days[i] = day_row
            replaced = True
            break
    if not replaced:
        days.append(day_row)
    days.sort(key=lambda d: d.get("date", ""))

    stats_doc = {
        "as_of": today,
        "updated_at": updated_at,
        "source": "https://t.me/<username> public pages",
        "items": new_items,
    }
    STATS.write_text(json.dumps(stats_doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    HISTORY.write_text(json.dumps({"days": days}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"done: ok={ok} unavailable={no_data} error={failed} total={len(sites)} days={len(days)}")
    return 0 if ok > 0 or no_data > 0 else 2


if __name__ == "__main__":
    raise SystemExit(main())
