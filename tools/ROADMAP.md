# Public toolbox integration roadmap

The main website is the destination for public tools. The separate CG Studios repo is research and prototyping, not a second public site. No mandatory account, paid API, or server processing unless a feature explicitly needs one and the tradeoff is approved. Do not count a catalog item or a link as a working tool.

## Existing foundation

- **Career Suite**: integrated entry point and explicit, local job-target/draft transfers between the existing Resume Builder, ATS Checker and Cover Letter Builder. Preserve original routes and existing exports; do not silently replace an existing draft or insert unverified qualifications.
- **File Converter**: extend existing image, media, document/PDF, text/data, ZIP, utility and batch modules before creating duplicate converters.
- **Goblin Editor**: retain the current video editor; editable source needs to be recovered before substantial changes.
- **Asset Forge**: retain the existing asset-library and graphic assembly workflow.

## Incremental groups

| Group | Reuse or improve | Needs validation |
|---|---|---|
| Career | Existing resume, ATS and cover letter; next: shared application profiles, explicit version selection, better parsing and consistent exports. | Cross-browser storage, PDF/DOCX and accessibility, heuristics not hiring guarantees. |
| File and conversion | Existing File Converter; shared file detection, batch queues and useful upstream conversions. | Browser file/memory limits, actual input/output, no unsupported formats advertised. |
| PDF and documents | Existing converter plus upstream PDF engines, add page organization, annotations, forms and other verified gaps. | No claim of true content redaction without independent extraction checks. |
| Image and design | Existing converter and Asset Forge plus reusable canvas operations. | Preserve transparent images, batch limits and correct exports. |
| Audio and video | Existing conversion/editor workflows; upstream trimming, fades, levels, waveform, captions and codec capabilities where useful. | Codec availability, memory, true progress and large-file handling. |
| Calculators | Reuse tested upstream logic and CG Studios baseline only after numerical and domain tests. | Accuracy, precision, units and disclaimers for specialized calculations. |
| Developer, data, network | Formatters, validators, local transformations and IP utilities. | No browser-only promise of arbitrary network scanning or server access. |
| Privacy and security | Local metadata and cryptographic operations from vetted engines. | Dependency and cryptographic review, actual removal or encryption tests. |
| Writing, business, productivity | Existing text/document processing and useful upstream functions with a shared interface. | Avoid invented claims, account/tax/legal guarantees, or untested document output. |

## Source and verification process

1. Start with the December 11, 2026 Open Jellykit and ToolBox snapshots and the 53 candidate source registry in [CG Studios](https://github.com/TheChristianBoss/Website).
2. Inventory the actual main-site tools and upstream tool identifiers. The snapshots contain 1,394 catalog entries, including duplicates and preset shortcuts; this is not the number of distinct proven features.
3. For each feature, record source, exact version, license and third-party notices, existing overlap, required dependencies, test cases and the intended public route.
4. Reuse compatible, validated logic; improve where a gap is real; consolidate redundant tools; implement new capabilities only when needed.
5. Test functionality, exports, mobile accessibility and storage safety before adding a public directory link. Keep all existing tool URLs valid.
6. Preserve applicable licenses, including those of dependencies and assets; do not wholesale import all candidates.

Do not modify Projects, Bible, or private jobs portal as part of this tool migration.
