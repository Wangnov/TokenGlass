# Contributing to TokenGlass

Thank you for helping make AI coding telemetry transparent, lightweight, and visually refined.

## Adding a New Collector

1. Create `collectors/<tool_name>.py` implementing:
   ```python
   def collect(buckets, cutoff_ts, notes, home_dir=None):
       ...
   ```
2. Use shared helpers from `collectors/common.py`:
   - `parse_iso_ts()` for Python 3.9+ safe ISO timestamp parsing
   - `normalize_model()` for canonical family + snapshot-stripped model IDs
   - `normalize_effort()` for 5-tier thinking effort bucketing
   - `anonymize_account()` so email addresses never enter telemetry
   - `add_rec()` to accumulate into daily buckets
3. Guard file access against `PermissionError` by appending `f"permission_denied:{path}"` to `notes`.
4. Register the collector in `collectors/__init__.py`.
5. Add an anonymized unit test fixture in `tests/test_collectors.py`.

## Updating Official API Pricing

1. Edit `pricing.json` directly or preview diffs with:
   ```bash
   python3 scripts/sync_pricing.py
   ```
2. Always include the official `source_url` and accurate `cache_read` / `cache_write_5m` / `cache_write_1h` rates.

## Adding a Theme Preset

1. Add a `:root[data-brand-theme="your-preset"]` block in `web/styles.css`.
2. Add the matching accent entry to `PRESET_ACCENTS` in `web/poster.js` and register it in `PRESET_ORDER` in `web/app.js`.
3. Verify contrast in both Light and Dark modes.

## Pre-PR Verification

```bash
python3 -m unittest discover -s tests -v
cd server && go test -v -race ./... && cd ..
python3 scripts/privacy_audit.py
```
