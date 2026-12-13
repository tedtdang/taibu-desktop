"""Đối chiếu độc lập Tứ Trụ Bát Tự + ngày Âm lịch Tử Vi trong src/eval/goldens với sxtwl.

Chạy: pip install sxtwl && python -I scripts/eval/crosscheck_sxtwl.py
Quy ước giống app: giờ đồng hồ địa phương, Tiết Khí theo thời điểm chính xác, Dạ Tý 23:00 đổi ngày.
"""
import json
import pathlib
import sys

import sxtwl

STEMS = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"]
BRANCHES = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"]
LAP_XUAN = 3


def gz(g):
    return f"{STEMS[g.tg]} {BRANCHES[g.dz]}"


def jie_minutes(day):
    if not day.hasJieQi() or day.getJieQi() % 2 == 0:
        return None
    t = sxtwl.JD2DD(day.getJieQiJD())
    return int(t.h) * 60 + int(t.m) + (1 if t.s >= 30 else 0), day.getJieQi()


def expected(inp):
    day = (
        sxtwl.fromLunar(inp["year"], inp["month"], inp["day"], inp["isLeapMonth"])
        if inp["isLunar"]
        else sxtwl.fromSolar(inp["year"], inp["month"], inp["day"])
    )
    minutes = inp["hour"] * 60 + inp["minute"]
    year_gz, month_gz = day.getYearGZ(), day.getMonthGZ()
    jie = jie_minutes(day)
    if jie and minutes < jie[0]:
        prev = day.before(1)
        month_gz = prev.getMonthGZ()
        if jie[1] == LAP_XUAN:
            year_gz = prev.getYearGZ()
    zi_day = day.after(1) if inp["hour"] >= 23 else day
    hour_gz = zi_day.getHourGZ(0) if inp["hour"] >= 23 else day.getHourGZ(inp["hour"])
    pillars = [gz(year_gz), gz(month_gz), gz(zi_day.getDayGZ()), gz(hour_gz)]
    lunar = (
        f"Ngày {zi_day.getLunarDay()} tháng {zi_day.getLunarMonth()}"
        f"{' (nhuận)' if zi_day.isLunarLeap() else ''} năm {gz(zi_day.getYearGZ(True))}"
    )
    near_jie = jie is not None and abs(minutes - jie[0]) <= 5
    return pillars, lunar, near_jie


def main():
    root = pathlib.Path(__file__).resolve().parents[2] / "src" / "eval" / "goldens"
    files = sorted(root.glob("case-*.json"))
    failures = 0
    for f in files:
        g = json.loads(f.read_text(encoding="utf-8"))
        pillars, lunar, near_jie = expected(g["input"])
        actual = [p.split(": ", 1)[1].split(" [")[0] for p in g["bazi"]["pillars"]]
        zw_lunar = g["ziwei"]["lunar"].split(" (")[0] if "(nhuận)" not in g["ziwei"]["lunar"] else g["ziwei"]["lunar"].rsplit(" (", 1)[0]
        problems = []
        if actual != pillars:
            problems.append(f"Tứ Trụ app={actual} sxtwl={pillars}")
        if zw_lunar != lunar:
            problems.append(f"Âm lịch Tử Vi app='{zw_lunar}' sxtwl='{lunar}'")
        if problems:
            failures += 1
            tag = " (sát giờ giao Tiết ±5 phút)" if near_jie else ""
            print(f"✗ {g['id']} {g['label']}{tag}")
            for p in problems:
                print(f"    {p}")
    print(f"{len(files) - failures}/{len(files)} ca khớp sxtwl")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
