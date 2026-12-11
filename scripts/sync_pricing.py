#!/usr/bin/env python3
"""Optional stdlib utility to compare pricing.json against LiteLLM's public model pricing registry.

Usage:
  python3 scripts/sync_pricing.py          # dry-run diff
  python3 scripts/sync_pricing.py --apply  # update matching model entries in pricing.json
"""

import argparse
import datetime
import json
import os
import urllib.request

LITELLM_URL = "https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json"
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PRICING_PATH = os.path.join(ROOT_DIR, "pricing.json")


def per_million(val):
    return round(float(val) * 1_000_000, 4)


def main():
    parser = argparse.ArgumentParser(description="Compare TokenGlass pricing.json with LiteLLM registry")
    parser.add_argument("--apply", action="store_true", help="Write updated rates back to pricing.json")
    parser.add_argument("--url", default=LITELLM_URL)
    args = parser.parse_args()

    with open(PRICING_PATH, "r", encoding="utf-8") as f:
        pricing = json.load(f)

    req = urllib.request.Request(args.url, headers={"User-Agent": "TokenGlass-PricingSync/1.0"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        remote = json.loads(resp.read().decode("utf-8"))

    changed = 0
    for model_id, entry in pricing.get("models", {}).items():
        r = remote.get(model_id)
        if not isinstance(r, dict):
            continue
        r_in = r.get("input_cost_per_token")
        r_out = r.get("output_cost_per_token")
        r_cr = r.get("cache_read_input_token_cost")
        if r_in is None or r_out is None:
            continue
        new_in = per_million(r_in)
        new_out = per_million(r_out)
        new_cr = per_million(r_cr) if r_cr is not None else entry["cache_read"]
        if (new_in, new_out, new_cr) != (entry["input"], entry["output"], entry["cache_read"]):
            changed += 1
            print(f"[DIFF] {model_id}:")
            print(f"  local : in=${entry['input']}  cr=${entry['cache_read']}  out=${entry['output']}")
            print(f"  remote: in=${new_in}  cr=${new_cr}  out=${new_out}")
            if args.apply:
                entry["input"] = new_in
                entry["output"] = new_out
                entry["cache_read"] = new_cr

    if changed == 0:
        print("All matched models in pricing.json are up to date.")
    elif args.apply:
        pricing["updated_at"] = datetime.date.today().isoformat()
        with open(PRICING_PATH, "w", encoding="utf-8") as f:
            json.dump(pricing, f, ensure_ascii=False, indent=2)
            f.write("\n")
        print(f"Updated {changed} model(s) in {PRICING_PATH}.")
    else:
        print(f"\nFound {changed} difference(s). Run with --apply to update pricing.json.")


if __name__ == "__main__":
    main()
