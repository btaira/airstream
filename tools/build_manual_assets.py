"""Render the source scans and extract an OCR reading layer with Windows OCR.

Run with the Codex bundled Python (pypdfium2 and Pillow are required). The
original PDF remains the source of truth; OCR is a best-effort reading aid.
"""
from __future__ import annotations

import json
import subprocess
import tempfile
from pathlib import Path

import pypdfium2 as pdfium

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "original_documents" / "1978_Excella_500_Repair_Manual_Chapters"
OUTPUT = ROOT / "site" / "manual"
CHAPTERS = {
    "Air Conditioner.pdf": "air-conditioner",
    "Brakes.pdf": "brakes",
    "Chassis.pdf": "chassis",
    "Drainange.pdf": "drainage",
    "Electrical.pdf": "electrical",
    "Furnace.pdf": "furnace",
    "Interior.pdf": "interior",
    "LPG.pdf": "lpg",
    "Ranger and Oven.pdf": "range-and-oven",
    "Refrigerator.pdf": "refrigerator",
    "Shell.pdf": "shell",
    "Water Heater.pdf": "water-heater",
    "water.pdf": "water",
}

# Use Windows Runtime APIs in a single PowerShell process to avoid startup cost
# per page. Output is JSON Lines so an interrupted run can be resumed.
OCR_SCRIPT = r'''
param([string]$InputList, [string]$ResultFile)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType=WindowsRuntime]
$null = [Windows.Storage.Streams.DataWriter, Windows.Storage.Streams, ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType=WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType=WindowsRuntime]
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
} | Select-Object -First 1
function Wait-Operation($Operation, [Type]$ResultType) {
    $task = $asTask.MakeGenericMethod($ResultType).Invoke($null, @($Operation))
    $task.GetAwaiter().GetResult()
}
$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
if ($null -eq $engine) { throw 'No Windows OCR language is installed.' }
foreach ($path in [System.IO.File]::ReadAllLines($InputList)) {
    try {
        $stream = [Windows.Storage.Streams.InMemoryRandomAccessStream]::new()
        $writer = [Windows.Storage.Streams.DataWriter]::new($stream.GetOutputStreamAt(0))
        $writer.WriteBytes([System.IO.File]::ReadAllBytes($path))
        $null = Wait-Operation ($writer.StoreAsync()) ([uint32])
        $writer.DetachStream() | Out-Null
        $stream.Seek(0)
        $decoder = Wait-Operation ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
        $bitmap = Wait-Operation ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
        $result = Wait-Operation ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
        $lines = @($result.Lines | ForEach-Object { $_.Text })
        $record = @{ path = $path; text = ($lines -join "`n") } | ConvertTo-Json -Compress -Depth 5
        [System.IO.File]::AppendAllText($ResultFile, $record + "`n", [System.Text.UTF8Encoding]::new($false))
        $bitmap.Dispose(); $stream.Dispose()
    } catch {
        [Console]::Error.WriteLine("OCR failed for ${path}: $_")
        $record = @{ path = $path; text = ''; error = $_.ToString() } | ConvertTo-Json -Compress
        [System.IO.File]::AppendAllText($ResultFile, $record + "`n", [System.Text.UTF8Encoding]::new($false))
    }
}
'''


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    index = {}
    pending = []
    for filename, slug in CHAPTERS.items():
        directory = OUTPUT / slug
        directory.mkdir(parents=True, exist_ok=True)
        target = directory / "index.json"
        existing = json.loads(target.read_text(encoding="utf-8")) if target.exists() else {}
        old_pages = {p["number"]: p for p in existing.get("pages", [])}
        pdf = pdfium.PdfDocument(str(SOURCE / filename))
        pages = []
        for number in range(1, len(pdf) + 1):
            page = pdf[number - 1]
            path = directory / f"{number:03d}.webp"
            if not path.exists():
                bitmap = page.render(scale=2)
                image = bitmap.to_pil().convert("RGB")
                image.save(path, "WEBP", quality=88, method=4)
                width, height = image.size
                image.close(); bitmap.close()
            else:
                from PIL import Image
                with Image.open(path) as image:
                    width, height = image.size
            old = old_pages.get(number, {})
            record = {"number": number, "width": width, "height": height,
                      "image": path.name, "text": old.get("text", "")}
            if "figures" in old:
                record["figures"] = old["figures"]
            pages.append(record)
            if not record["text"]:
                pending.append(path.resolve())
            page.close()
        pdf.close()
        index[slug] = {"pages": pages}
        if "contents" in existing:
            index[slug]["contents"] = existing["contents"]
        target.write_text(json.dumps(index[slug], ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Rendered {slug}: {len(pages)} pages", flush=True)

    if pending:
        with tempfile.TemporaryDirectory(prefix="airstream-ocr-") as temp:
            temp = Path(temp)
            script = temp / "ocr.ps1"
            listing = temp / "pages.txt"
            results = temp / "results.jsonl"
            script.write_text(OCR_SCRIPT, encoding="utf-8")
            listing.write_text("\n".join(map(str, pending)), encoding="utf-8")
            results.touch()
            subprocess.run(["powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", str(script),
                            str(listing), str(results)], check=True)
            for line in results.read_text(encoding="utf-8").splitlines():
                result = json.loads(line)
                path = Path(result["path"])
                record = index[path.parent.name]["pages"][int(path.stem) - 1]
                record["text"] = result["text"]
                if result.get("error"):
                    record["ocrError"] = result["error"]
    for slug, data in index.items():
        (OUTPUT / slug / "index.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Finished {sum(len(x['pages']) for x in index.values())} pages.", flush=True)


if __name__ == "__main__":
    main()
