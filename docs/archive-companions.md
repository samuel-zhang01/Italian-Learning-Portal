# Private archive companions

The private study archive has bilingual companions beside its original files. Open
`Organised/Companion_Index_EN-IT.html` to browse them and `Organised/vocab.csv` for
the simple Italian, word type and English meaning list.

The 12 December 2026 review covers 76 native files, including three administrative documents. The archive contains 182 companions: 76 PDFs, 76 HTML guides, 15 editable presentations, 14 Word documents and one workbook. The teaching guides cover 1,127 pages or slides and 469 exercise groups. The vocabulary CSV has 3,057 unique Italian word and English meaning pairs. All 2,900 previous entries retain their Word Quest mappings.

The latest six Course 3 sources cover Weeks 6–9. The beginner Week 7 handout and the pre-intermediate conditional handout have separate guides. The latter keeps its original filename, `PDF.pdf`.

Original files and their names are preserved so existing source references keep
working. Every native PDF, presentation, Word document and workbook receives a
PDF and searchable HTML guide. Presentations, Word documents and the glossary
also receive a companion in their native format. The original pages are
interleaved with English and Italian explanations, exercise methods, new worked
examples, self-checks and a complete file glossary. Grammar references appear
once at the end of each guide. Native presentation annotations remain editable;
the original slides are retained as images, and the original decks remain
available. The hotel deck's supplied video is embedded in its native companion.

Independent homework uses parallel examples with different details. Missing
external audio and source ambiguities are identified; they are not replaced with
invented transcripts or answer keys. Administrative documents receive a short
reference note. Certificate contents are neither copied nor analysed. Older
generated HTML notes are listed separately from verified class sources.

The reviewed content and checksum inventory live under ignored
`data/incoming/archive-companions/`. Rendering caches and visual QA stay under
ignored `work/archive-companions/`. All generated study files stay under ignored
`Organised/`. None of these directories belongs in `site-dist/` or Git.

The private renderers use an isolated runtime:

```bash
python3 -m pip install --target work/archive-companions/python-runtime -r scripts/archive-companion-requirements.txt
npm install --prefix work/archive-companions/node-runtime --no-package-lock pptxgenjs@4.0.1
python3 scripts/build_archive_companions.py --resume
python3 scripts/build_archive_vocabulary.py
python3 scripts/check_archive_companions.py --native --resume --index
```

The QA helper uses the installed PPTX skill's LibreOffice wrapper and validator.
It verifies original checksums, complete page coverage, both exercise languages,
interleaved source text, output hashes and page bounds. It renders every native
Office companion and produces contact sheets for every presentation slide.
Visual inspection of those images remains a separate required step.

The original 13 companion decks passed schema, rendering, text-retention and visual checks. The two Week 8–9 decks add 189 editable slides, bringing the combined total to 3,040. All 14 Word companions opened and rendered.
Original checksums, workbook cells and embedded video bytes were preserved.
The index and a representative HTML guide passed seven phone/desktop layout
checks; all index links resolved. The retained evidence is
`data/incoming/archive-companions/final-acceptance.json`, with detailed visual
audits under that private folder and `work/archive-companions/`.

The material-review helper excludes generated `__Companion_EN-IT` files from
future source imports. Its archive selection matches the 66 original teaching
PDF/PPTX/DOCX files; the vocabulary builder reads the workbook directly.

Source images retain inherited table clipping and overlapping headings. The
companion's separate grammar references remain readable. Vocabulary references
can contain general dictionary senses; the review does not claim that every
possible contextual sense was manually checked.

Rebuilding replaces generated companions. Back up any personal edits to those
generated files first; original class documents are never changed. Resume only
reuses outputs whose content, renderer, grammar references and hashes match.
