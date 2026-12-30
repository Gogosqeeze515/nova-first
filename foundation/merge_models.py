"""Merge two compatible local Hugging Face checkpoints into a Reepd derivative.

This does not download models or send prompts/weights to a hosted provider.
Both inputs must be models you are licensed to modify and redistribute.
"""
import argparse
import os
import subprocess
import tempfile
from pathlib import Path

try:
    from transformers import AutoConfig
except ImportError as exc:
    raise SystemExit("Install transformers and mergekit first: pip install transformers mergekit") from exc


def architecture_signature(path):
    cfg = AutoConfig.from_pretrained(path, local_files_only=True, trust_remote_code=False)
    keys = ("model_type", "hidden_size", "num_hidden_layers", "num_attention_heads",
            "num_key_value_heads", "intermediate_size", "vocab_size")
    return {key: getattr(cfg, key, None) for key in keys}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", default=os.getenv("REEPD_BASE_MODEL"), help="Local base checkpoint directory")
    parser.add_argument("--specialist", default=os.getenv("REEPD_SPECIALIST_MODEL"), help="Local compatible specialist checkpoint directory")
    parser.add_argument("--out", default="artifacts/reepd-merged")
    parser.add_argument("--weight", type=float, default=0.5, help="SLERP interpolation amount, 0..1")
    parser.add_argument("--dtype", choices=("float16", "bfloat16", "float32"), default="bfloat16")
    args = parser.parse_args()
    if not args.base or not args.specialist:
        parser.error("Provide --base and --specialist, or set REEPD_BASE_MODEL and REEPD_SPECIALIST_MODEL")
    for label, path in (("base", args.base), ("specialist", args.specialist)):
        if not Path(path).is_dir():
            parser.error(f"{label} checkpoint must be an existing local directory: {path}")
    if not 0.0 <= args.weight <= 1.0:
        parser.error("--weight must be between 0 and 1")

    base_sig = architecture_signature(args.base)
    specialist_sig = architecture_signature(args.specialist)
    if base_sig != specialist_sig:
        differences = [f"{k}: {base_sig[k]} != {specialist_sig[k]}" for k in base_sig if base_sig[k] != specialist_sig[k]]
        raise SystemExit("Checkpoints are not structurally compatible for this merge:\n" + "\n".join(differences))

    output = Path(args.out)
    output.parent.mkdir(parents=True, exist_ok=True)
    config = f"""models:
  - model: {Path(args.base).resolve()}
    parameters:
      weight: 1.0
  - model: {Path(args.specialist).resolve()}
    parameters:
      weight: 1.0
merge_method: slerp
base_model: {Path(args.base).resolve()}
parameters:
  t: {args.weight}
dtype: {args.dtype}
"""
    with tempfile.NamedTemporaryFile("w", suffix=".yml", encoding="utf-8", delete=False) as handle:
        handle.write(config)
        config_path = handle.name
    try:
        subprocess.run(["mergekit-yaml", config_path, str(output), "--cuda", "--lazy-unpickle"], check=True)
    except FileNotFoundError as exc:
        raise SystemExit("mergekit-yaml is missing. Install with: pip install mergekit") from exc
    finally:
        Path(config_path).unlink(missing_ok=True)
    print(f"Merged checkpoint saved to {output}")
    print("Next: evaluate it, then run supervised distillation/fine-tuning before production.")


if __name__ == "__main__":
    main()
