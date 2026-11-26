# Airstream

Technical documents and restoration records for a **1979 Airstream Sovereign**.

## Key files

- [`manuals/1978_Airstream_Excella_500_Service_Manual.pdf`](manuals/1978_Airstream_Excella_500_Service_Manual.pdf) - all 13 factory service sections assembled into one 275-page PDF.
- [`original_documents/1978_Excella_500_Repair_Manual_Chapters/`](original_documents/1978_Excella_500_Repair_Manual_Chapters/) - the untouched source chapter PDFs, preserving their original filenames.
- [`notes/trailer-certification-panel.md`](notes/trailer-certification-panel.md) - transcription and explanation of the certification plate.
- [`metadata/airstream-source-manifest.json`](metadata/airstream-source-manifest.json) - source URLs, hashes, page counts, and chapter order.
- [`reports/1978_Airstream_Excella_500_Service_Manual_QA.txt`](reports/1978_Airstream_Excella_500_Service_Manual_QA.txt) - merge and render-verification results.

## Compatibility note

The service material is labeled **1978 Excella 500**, not 1979 Sovereign. Much of the chassis, shell, plumbing, electrical, and appliance construction is applicable, but model-year-specific wiring, appliance models, tank arrangements, and component details should be cross-checked against the trailer and an exact-year owner's manual.

Airstream's current manuals and archive database is available at:

- https://www.airstream.com/support-tools/owner-resources/owners-manuals-parts-books/

The previously published direct URL for the 1979 owner's manual currently redirects into an error loop, so it was not archived here as an original file.

## Airstream Field Guide

The static web app opens with an interactive 1979 Sovereign photo, then takes you through the 1978 Excella 500 service manual in factory chapter order. It includes all 275 page scans, links to the original chapter PDFs, checked chapter contents, selected inline figure crops, and full-text search. The search index and reading layer use OCR. Use the original scans for repair instructions, diagrams, and specifications.

To build and preview locally with Node.js 24:

```sh
node tools/build_site.mjs
node tools/preview_site.mjs
```

Open [the local preview](http://127.0.0.1:4173/airstream/). The preview uses the same repository subpath as a GitHub Pages project site.

For GitHub Pages, commit and push the site files and `.github/workflows/deploy-field-guide.yml` to the repository’s default branch (`main`). GitHub lists the manual workflow only after the file reaches that branch. Set **Settings → Pages → Source** to **GitHub Actions**, then open **Actions → Deploy Airstream Field Guide → Run workflow**.

The workflow builds and uploads only `dist/`. Before pushing to a public repository or deploying the site, verify redistribution rights for the manual and confirm that the overview photo may be embedded. The photo loads directly from the [Airstreamer listing](https://airstreamer.jp/2026/11/10/1979-airstream-sovereign-31-145/) and is credited on the overview.

The build reads the committed scans and OCR from `site/manual/`. To regenerate them on Windows, use Python with Pillow and pypdfium2 and an installed English Windows OCR language. Run `python tools/build_manual_assets.py`, then `python tools/enrich_manual_assets.py` to apply the checked contents and selected crops. Shell page 3-30 is listed in the printed contents but absent from the supplied chapter PDF.

## Verify or rebuild

Ubuntu/Debian prerequisites:

```bash
sudo apt-get install qpdf poppler-utils
python -m pip install -r requirements.txt
```

Verify the committed originals and combined PDF:

```bash
python tools/rebuild_manual.py --verify
```

Rebuild the combined PDF from the preserved original chapters:

```bash
python tools/rebuild_manual.py --rebuild
```

## Rights

These files are retained for personal archival, maintenance, and restoration reference. See [`RIGHTS.md`](RIGHTS.md). Copyright and trademarks remain with their respective owners.
