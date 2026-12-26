#!/usr/bin/env python3
"""Het taalmodel voor /app/vraag/ (laag 2) ophalen, controleren en klaarzetten voor R2.

Gebruik (vanuit de repo, geen extra pakketten nodig):
  python3 pipeline/model.py haal                 alles uit pipeline/model.json ophalen en controleren
  python3 pipeline/model.py controleer           alleen controleren wat er staat (sha256 en grootte)
  python3 pipeline/model.py vastleggen <id>      pipeline/model.json opnieuw maken voor een model uit BRONNEN

Uitvoer in pipeline/out/model/ (niet in git):
  bestanden/<sleutel>      de bestanden, onder hun R2-sleutel (model/<id>/resolve/<versie>/...)
  sleutels.tsv             sleutel, grootte, sha256 en pad op schijf: de lijst om te uploaden

De site leest dezelfde lijst (pipeline/model.json) en controleert elk bestand na het downloaden op het toestel.
De bronnen staan op een vaste versie (commit); een ander bestand dan het vastgelegde wordt geweigerd.
"""
import hashlib
import json
import re
import sys
import urllib.request
from pathlib import Path

HIER = Path(__file__).resolve().parent
LIJST = HIER / "model.json"
UIT = HIER / "out" / "model"

HF = "https://huggingface.co"
LIBS = "https://raw.githubusercontent.com/mlc-ai/binary-mlc-llm-libs/146ed9cd4b4062e967b017fd2291f7106b50599f/web-llm-models/v0_2_87/base"

BIBLIOTHEEK = ("https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/lib/index.js", "model/webllm-0.2.89/index.js")

QWEN = {"buffer": 134217728, "verzoek": {"extra_body": {"enable_thinking": False}}, "record": {
    "overrides": {"context_window_size": 4096, "max_history_size": 1, "conv_config": {"stop_token_ids": [248046, 248044]}}}}

# Alleen modellen met een vrije licentie (Apache 2.0), voorgecompileerd voor WebLLM.
# "versie" komt in de sleutel: verhoog ze bij elk ander bestand, want browsers bewaren per adres.
# "webllm" gaat ongewijzigd naar de site: de instellingen uit de modellijst van WebLLM 0.2.89.
BRONNEN = {
    "gemma-4-e2b-q4f16": {
        "naam": "Gemma 4 E2B", "licentie": "Apache-2.0", "herkomst": "google/gemma-4-E2B-it",
        "repo": "mlc-ai/gemma-4-E2B-it-q4f16_1-MLC", "commit": "633df598b7a473759367855273c63912c9e2bc9a",
        "wasm": "gemma-4-E2B-it-q4f16_1_cs512-webgpu.wasm", "versie": "1",
        "webllm": {"buffer": 201326592, "verzoek": {}, "record": {
            "model_manifest": "mlc-model-manifest.json", "overrides": {"context_window_size": 4096}}},
    },
    "qwen3.5-2b-q4f16": {
        "naam": "Qwen3.5 2B", "licentie": "Apache-2.0", "herkomst": "Qwen/Qwen3.5-2B",
        "repo": "mlc-ai/Qwen3.5-2B-q4f16_1-MLC", "commit": "dd74e9c8a20c4546df85c844103bff87b6dcacad",
        "wasm": "Qwen3.5-2B-q4f16_1_cs1k-webgpu.wasm", "versie": "1",
        "webllm": QWEN,
    },
    "qwen3.5-0.8b-q4f16": {
        "naam": "Qwen3.5 0.8B", "licentie": "Apache-2.0", "herkomst": "Qwen/Qwen3.5-0.8B",
        "repo": "mlc-ai/Qwen3.5-0.8B-q4f16_1-MLC", "commit": "0ec138972555613c1d7812a821778ad0398c8790",
        "wasm": "Qwen3.5-0.8B-q4f16_1_cs1k-webgpu.wasm", "versie": "1",
        "webllm": QWEN,
    },
}
NODIG = re.compile(r"^(mlc-chat-config\.json|mlc-model-manifest\.json|tensor-cache\.json|tokenizer\.json|params_shard_\d+\.bin)$")


def sha256(pad):
    h = hashlib.sha256()
    with open(pad, "rb") as f:
        while blok := f.read(1 << 20):
            h.update(blok)
    return h.hexdigest()


def haal(url, doel):
    """Naar <doel>.deel en pas daarna op zijn plaats; een onderbroken download gaat verder waar hij was."""
    doel.parent.mkdir(parents=True, exist_ok=True)
    deel = doel.with_name(doel.name + ".deel")
    begin = deel.stat().st_size if deel.exists() else 0
    vraag = urllib.request.Request(url, headers={"User-Agent": "planb72-pipeline", **({"Range": f"bytes={begin}-"} if begin else {})})
    with urllib.request.urlopen(vraag, timeout=120) as r, open(deel, "ab" if begin and r.status == 206 else "wb") as f:
        while blok := r.read(1 << 20):
            f.write(blok)
    deel.rename(doel)


def klopt(f, pad):
    return pad.exists() and pad.stat().st_size == f["bytes"] and sha256(pad) == f["sha256"]


def op_schijf(f):
    return UIT / "bestanden" / f["sleutel"]


def vastleggen(mid):
    b = BRONNEN[mid]
    with urllib.request.urlopen(f"{HF}/api/models/{b['repo']}/tree/{b['commit']}?recursive=1", timeout=60) as r:
        boom = json.load(r)
    basis = f"model/{mid}/resolve/{b['versie']}"
    werk = [(f"{HF}/{b['repo']}/resolve/{b['commit']}/{x['path']}", f"{basis}/{x['path']}", (x.get("lfs") or {}).get("oid"))
            for x in boom if NODIG.match(x["path"])]
    werk.append((f"{LIBS}/{b['wasm']}", f"{basis}/model.wasm", None))
    werk.append((*BIBLIOTHEEK, None))
    bestanden = []
    for url, sleutel, verwacht in werk:
        pad = UIT / "bestanden" / sleutel
        if not pad.exists():
            haal(url, pad)
        som = sha256(pad)
        if verwacht and som != verwacht:
            sys.exit(f"{sleutel}: sha256 {som} wijkt af van de bron ({verwacht})")
        bestanden.append({"sleutel": sleutel, "bytes": pad.stat().st_size, "sha256": som, "bron": url})
        print(f"  {sleutel}  {pad.stat().st_size / 1e6:.1f} MB", flush=True)
    bestanden.sort(key=lambda f: f["sleutel"])
    LIJST.write_text(json.dumps({
        "id": mid, "naam": b["naam"], "licentie": b["licentie"], "herkomst": b["herkomst"], "basis": f"/data/{basis}/",
        "bibliotheek": BIBLIOTHEEK[1], "webllm": b["webllm"],
        "bytes": sum(f["bytes"] for f in bestanden), "bestanden": bestanden,
    }, indent=1, ensure_ascii=False) + "\n")
    print(f"{LIJST}: {len(bestanden)} bestanden")


def main():
    wat = sys.argv[1] if len(sys.argv) > 1 else ""
    if wat == "vastleggen" and len(sys.argv) > 2 and sys.argv[2] in BRONNEN:
        vastleggen(sys.argv[2])
    elif wat not in ("haal", "controleer"):
        sys.exit(__doc__)
    lijst = json.loads(LIJST.read_text())
    fout = 0
    regels = []
    for f in lijst["bestanden"]:
        pad = op_schijf(f)
        if wat == "haal" and not klopt(f, pad):
            pad.unlink(missing_ok=True)
            haal(f["bron"], pad)
        if klopt(f, pad):
            regels.append(f"{f['sleutel']}\t{f['bytes']}\t{f['sha256']}\t{pad}")
        else:
            fout += 1
            print(f"FOUT {f['sleutel']}: ontbreekt of wijkt af")
    if fout:
        sys.exit(f"{fout} van {len(lijst['bestanden'])} bestanden kloppen niet.")
    (UIT / "sleutels.tsv").write_text("sleutel\tbytes\tsha256\tbestand\n" + "\n".join(regels) + "\n")
    print(f"{len(regels)} bestanden in orde, {lijst['bytes'] / 1e6:.0f} MB. Uploadlijst: {UIT / 'sleutels.tsv'}")


if __name__ == "__main__":
    main()
