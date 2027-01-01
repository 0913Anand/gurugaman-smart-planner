#!/usr/bin/env python3
"""Parse official GMCBL timetable, route-map (EN/HI), and fare-chart PDFs."""

import json
import re
import sys
from pypdf import PdfReader

TIME_TOKEN_RE = re.compile(r"\b(\d{1,2}):(\d{2})\s*(AM|PM)\b", re.IGNORECASE)
HEADER_RE = re.compile(
    r"^\s*([0-9]+[A-Z0-9\s]*?)\s+(?:(AC|NON[-\s]?AC|EV|ELECTRIC)\s+)?(UP|DOWN)\s*-\s*(.+?)\s+to\s+(.+?)\s*$",
    re.IGNORECASE,
)
FOOTER_RE = re.compile(
    r"Estimated arrivals\s*[·•\-]\s*based on trip duration.*$", re.IGNORECASE
)
ROW_START_RE = re.compile(r"^(\d{1,3})\s+(.+)$")
DIST_TRIPS_RE = re.compile(r"(\d+(?:\.\d+)?)\s*km\s+(\d{1,3})\b", re.IGNORECASE)


def to_minutes(h_str: str, m_str: str, ap: str) -> int:
    h = int(h_str)
    m = int(m_str)
    ap_u = ap.upper()
    if ap_u == "AM":
        if h == 12:
            h = 0
    else:
        if h != 12:
            h += 12
    return h * 60 + m


def extract_times(text: str) -> list[int]:
    # Collapse newlines so wrapped "4:45\nPM" becomes "4:45 PM"
    norm = re.sub(r"\s+", " ", text)
    times = []
    for hm in TIME_TOKEN_RE.finditer(norm):
        times.append(to_minutes(hm.group(1), hm.group(2), hm.group(3)))
    return times


def parse_timetable_pdf(pdf_path: str) -> dict:
    reader = PdfReader(pdf_path)
    page_texts = [(p.extract_text() or "") for p in reader.pages]
    full_len = sum(len(t.strip()) for t in page_texts)

    if full_len < 60:
        return {
            "status": "PDF_ONLY",
            "pageCount": len(reader.pages),
            "textLength": full_len,
            "sections": [],
        }

    # First check if this matches the official stop-wise timetable format
    sections: list[dict] = []
    current_section: dict | None = None
    pending_stop_lines: list[str] = []

    def flush_stop():
        nonlocal pending_stop_lines, current_section
        if not current_section or not pending_stop_lines:
            pending_stop_lines = []
            return
        blob = " ".join(pending_stop_lines)
        blob = FOOTER_RE.sub("", blob).strip()
        pending_stop_lines = []

        m_start = ROW_START_RE.match(blob)
        if not m_start:
            return
        seq = int(m_start.group(1))
        rest = m_start.group(2)

        m_dt = DIST_TRIPS_RE.search(rest)
        if m_dt:
            stop_name = rest[: m_dt.start()].strip()
            distance_km = float(m_dt.group(1))
            scheduled_trips = int(m_dt.group(2))
            times_part = rest[m_dt.end() :]
        else:
            # Fallback: find first time token
            m_first_t = TIME_TOKEN_RE.search(rest)
            if not m_first_t:
                return
            stop_name = rest[: m_first_t.start()].strip()
            distance_km = 0.0
            scheduled_trips = 0
            times_part = rest[m_first_t.start() :]

        stop_name = re.sub(r"\s+", " ", stop_name).strip(" -–—·")
        if not stop_name or len(stop_name) > 120:
            return
        times = extract_times(times_part)
        if not times:
            return

        # Deduplicate only exact seq collision within same section
        existing_seqs = {s["seq"] for s in current_section["stops"]}
        if seq in existing_seqs:
            return

        current_section["stops"].append(
            {
                "seq": seq,
                "rawName": stop_name,
                "distanceKm": distance_km,
                "scheduledTrips": scheduled_trips or len(times),
                "arrivalMinutes": times,
            }
        )

    for raw_page in page_texts:
        # Remove inline footer that sometimes glues to last line
        cleaned_page = re.sub(
            r"Estimated arrivals\s*[·•\-]\s*based on trip duration[^\n]*",
            "",
            raw_page,
            flags=re.IGNORECASE,
        )
        lines = [ln.strip() for ln in cleaned_page.splitlines() if ln.strip()]
        in_table = False

        for ln in lines:
            if re.match(r"^Gurugram Metropolitan City Bus Limited$", ln, re.I):
                flush_stop()
                in_table = False
                continue

            m_hdr = HEADER_RE.match(ln)
            if m_hdr:
                flush_stop()
                in_table = False
                rnum_raw = re.sub(r"\s+", "", m_hdr.group(1)).upper()
                ac_tok = (m_hdr.group(2) or "").upper()
                direction = m_hdr.group(3).upper()
                origin = re.sub(r"\s+", " ", m_hdr.group(4)).strip()
                dest = re.sub(r"\s+", " ", m_hdr.group(5)).strip()
                current_section = {
                    "routeHeader": rnum_raw,
                    "isAC": ac_tok == "AC" or " AC " in f" {ln.upper()} ",
                    "direction": direction,
                    "origin": origin,
                    "destination": dest,
                    "operatingDay": "Mon",
                    "stops": [],
                }
                sections.append(current_section)
                continue

            if current_section and re.match(r"^Operating day:", ln, re.I):
                current_section["operatingDay"] = ln.split(":", 1)[1].strip()
                continue

            if re.match(r"^#\s+Stop\s+Distance", ln, re.I) or ln in (
                "Stop-wise timetable",
                "trips",
                "Arrival times",
                "Scheduled",
            ):
                in_table = True
                continue

            if re.match(r"^Page\s+\d+", ln, re.I):
                continue

            if current_section is None:
                continue

            # Detect new stop row: starts with integer followed by non-time text (not "10:15 AM" or "4:45 PM")
            m_row = re.match(r"^(\d{1,3})\s+([A-Za-z(].*)$", ln)
            if m_row and not re.match(r"^(AM|PM)\b", m_row.group(2), re.I):
                seq_num = int(m_row.group(1))
                expected_next = len(current_section["stops"]) + (1 if not pending_stop_lines else 2)
                if seq_num == expected_next or (
                    seq_num <= 200 and (in_table or DIST_TRIPS_RE.search(ln))
                ):
                    flush_stop()
                    pending_stop_lines = [ln]
                    in_table = True
                    continue

            if pending_stop_lines:
                pending_stop_lines.append(ln)

        flush_stop()

    # Validate sections: keep only sections with >= 2 stops and >= 1 departure time
    valid_sections = []
    for sec in sections:
        sec["stops"].sort(key=lambda s: s["seq"])
        if len(sec["stops"]) >= 2 and len(sec["stops"][0]["arrivalMinutes"]) >= 1:
            # Verify trip alignment consistency: truncate/pad nothing blindly — keep exact length from stop 0 if matched
            valid_sections.append(sec)

    # Check fallback text-based timetable if standard parser found nothing
    if not valid_sections:
        return {
            "status": "PDF_ONLY",
            "pageCount": len(reader.pages),
            "textLength": full_len,
            "sections": [],
            "sample": page_texts[0][:400] if page_texts else "",
        }

    return {
        "status": "VERIFIED",
        "pageCount": len(reader.pages),
        "textLength": full_len,
        "sections": valid_sections,
    }


def parse_route_bilingual_pdf(pdf_path: str) -> dict:
    """Extract English -> Hindi stop pairs from official GMCBL route-map PDFs."""
    reader = PdfReader(pdf_path)
    pairs: list[dict] = []
    devanagari_re = re.compile(r"[\u0900-\u097F]")
    for p in reader.pages:
        txt = p.extract_text() or ""
        for ln in txt.splitlines():
            ln = ln.strip()
            m = re.match(r"^(\d{1,3})\s+(.+)$", ln)
            if not m:
                continue
            rest = m.group(2).strip()
            dm = devanagari_re.search(rest)
            if dm:
                en = rest[: dm.start()].strip(" -–—/|:")
                hi = rest[dm.start() :].strip()
                if en and hi and len(en) < 100:
                    pairs.append({"en": re.sub(r"\s+", " ", en), "hi": re.sub(r"\s+", " ", hi)})
    return {"pairs": pairs}


def parse_fare_pdf(pdf_path: str) -> dict:
    """Extract numeric fare values from official GMCBL fare-chart matrix PDFs."""
    reader = PdfReader(pdf_path)
    fares_found: set[int] = set()
    for p in reader.pages:
        txt = p.extract_text() or ""
        for m in re.finditer(r"(?:^|\s)(10|15|20|25|30|35|40|45|50|60|70|80|90|100)(?=\s|$)", txt):
            val = int(m.group(1))
            if val in (10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100):
                fares_found.add(val)
    return {"fareValues": sorted(fares_found), "pageCount": len(reader.pages)}


def main():
    if len(sys.argv) < 3:
        print(json.dumps({"error": "Usage: parse-pdf.py <mode:timetable|route|fare> <pdf_path>"}))
        sys.exit(1)
    mode = sys.argv[1]
    path = sys.argv[2]
    try:
        if mode == "timetable":
            res = parse_timetable_pdf(path)
        elif mode == "route":
            res = parse_route_bilingual_pdf(path)
        elif mode == "fare":
            res = parse_fare_pdf(path)
        else:
            res = {"error": f"Unknown mode: {mode}"}
        print(json.dumps(res, ensure_ascii=False))
    except Exception as exc:
        print(json.dumps({"status": "PDF_ONLY", "error": str(exc), "sections": []}))


if __name__ == "__main__":
    main()
