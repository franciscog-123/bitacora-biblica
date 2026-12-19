#!/usr/bin/env python3
"""Descarga y normaliza la Biblia Reina-Valera 1909 (Dominio Público) para uso 100% offline."""
import json, os, sys, urllib.request

BOOK_IDS = [
    "gen","exo","lev","num","deu","jos","jue","rut","1sa","2sa","1re","2re","1cr","2cr","esd","neh","est",
    "job","sal","pro","ecl","can","isa","jer","lam","eze","dan","ose","joe","amo","abd","jon","miq","nah",
    "hab","sof","hag","zac","mal","mat","mar","luc","jua","hec","rom","1co","2co","gal","efe","fil","col",
    "1ts","2ts","1ti","2ti","tit","flm","heb","san","1pe","2pe","1ju","2ju","3ju","jud","apo"
]

SOURCES = [
    ("thiagobodruk/bible (es_rvr)", "https://raw.githubusercontent.com/thiagobodruk/bible/master/json/es_rvr.json"),
    ("arron-taylor/bible-versions (rvr1909)", "https://raw.githubusercontent.com/arron-taylor/bible-versions/main/versions/es/rvr1909.json"),
    ("scrollmapper/bible_databases (RV1909)", "https://raw.githubusercontent.com/scrollmapper/bible_databases/master/formats/json/SpaRV1909.json"),
]

OUT_PATH = os.path.join("www", "data", "rvr1909.json")

def normalize_data(raw):
    books = {}
    if isinstance(raw, list) and len(raw) == 66 and isinstance(raw[0], dict) and "chapters" in raw[0]:
        for idx, b in enumerate(raw):
            chapters = []
            for ch in b["chapters"]:
                if isinstance(ch, list):
                    chapters.append([str(v).strip() for v in ch])
                elif isinstance(ch, dict):
                    keys = sorted(ch.keys(), key=lambda x: int(x) if str(x).isdigit() else 0)
                    chapters.append([str(ch[k]).strip() for k in keys])
            books[BOOK_IDS[idx]] = chapters
        return books if len(books) == 66 else None
    if isinstance(raw, dict) and isinstance(raw.get("books"), list) and len(raw["books"]) == 66:
        for idx, b in enumerate(raw["books"]):
            chapters = []
            chs = sorted(b.get("chapters", []), key=lambda c: int(c.get("chapter", 0)) if isinstance(c, dict) else 0)
            for ch in chs:
                if isinstance(ch, dict) and "verses" in ch:
                    vs = sorted(ch["verses"], key=lambda v: int(v.get("verse", 0)))
                    chapters.append([str(v.get("text", "")).strip() for v in vs])
                elif isinstance(ch, list):
                    chapters.append([str(v).strip() for v in ch])
            books[BOOK_IDS[idx]] = chapters
        return books if len(books) == 66 else None
    if isinstance(raw, dict) and len(raw) == 66:
        for idx, (_, ch_map) in enumerate(raw.items()):
            if not isinstance(ch_map, dict): return None
            chapters = []
            for ck in sorted(ch_map.keys(), key=lambda x: int(x) if str(x).isdigit() else 0):
                vm = ch_map[ck]
                if isinstance(vm, dict):
                    vk_sorted = sorted(vm.keys(), key=lambda x: int(x) if str(x).isdigit() else 0)
                    chapters.append([str(vm[vk]).strip() for vk in vk_sorted])
                elif isinstance(vm, list):
                    chapters.append([str(v).strip() for v in vm])
            books[BOOK_IDS[idx]] = chapters
        return books if len(books) == 66 else None
    return None

def main():
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    for label, url in SOURCES:
        print(f"[fetch-rvr1909] Intentando {label}: {url}")
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "BitacoraBiblicaBuilder/0.1"})
            with urllib.request.urlopen(req, timeout=45) as resp:
                raw = json.loads(resp.read().decode("utf-8-sig"))
            books = normalize_data(raw)
            if books and len(books) == 66:
                total_ch = sum(len(v) for v in books.values())
                total_vs = sum(len(ch) for v in books.values() for ch in v)
                payload = {
                    "meta": {"id": "rvr1909", "name": "Reina-Valera 1909 (Dominio Público)", "short": "RVR1909", "chapters": total_ch, "verses": total_vs, "source": label},
                    "books": books
                }
                with open(OUT_PATH, "w", encoding="utf-8") as f:
                    json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
                print(f"[fetch-rvr1909] OK: {label} ({total_ch} caps, {total_vs} vers., {os.path.getsize(OUT_PATH)/1048576:.2f} MB)")
                return 0
        except Exception as exc:
            print(f"[fetch-rvr1909] Error en {label}: {exc}")
    print("[fetch-rvr1909] AVISO: No se pudo descargar RVR1909. Se conserva muestra integrada + importador .json.")
    return 0

if __name__ == "__main__":
    sys.exit(main())
