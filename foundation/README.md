# Reepd Seed — foundation-model research

Reepd Seed is an independently implemented decoder-only Transformer. It starts
from random weights and does not load another company's pretrained model.
It is an initial research baseline, **not** a trained assistant and nowhere
near GPT-6-class capability.

## Requirements

- Python 3.10+
- PyTorch 2.4+ (a CUDA build is strongly recommended)
- A curated, legally usable, deduplicated training corpus
- GPU memory and compute sized to the selected configuration

Install PyTorch using the official instructions at https://pytorch.org/get-started/locally/.

## Prepare data

Place UTF-8 plain-text training documents in a directory, for example
`data/pretrain/`. Only include material you have rights and permission to
use. Remove private information, personal records, secrets, low-quality
duplicates and evaluation-set contamination. Keep a separate held-out
validation set; the initial script is a minimal pretraining baseline and
does not yet implement validation or distributed training.

## Run a small smoke experiment

```bash
python foundation/train.py --data-dir data/pretrain --steps 20 --batch-size 1 --context 128 --layers 2 --heads 2 --width 128
```

This checks the training path only. It does not produce a useful general
assistant. The default 12-layer configuration is much more demanding.

## Roadmap before Reepd can be a capable assistant

1. Build a tokenizer designed for multilingual text and code; byte tokens are
   only a transparent baseline.
2. Assemble and document a large, high-quality, licensed corpus with
   deduplication, filtering and provenance.
3. Add validation loss, perplexity, benchmark harnesses, reproducible runs,
   checkpoint recovery, distributed data parallel training and experiment
   tracking.
4. Scale model size and training compute based on measured learning curves.
5. Run supervised instruction tuning and preference/safety training on
   separately curated datasets.
6. Evaluate reasoning, coding, factuality, multilingual ability, robustness,
   privacy and safety against fixed held-out benchmarks.
7. Serve only a trained, evaluated checkpoint through a compatible inference
   server. Do not expose an untrained checkpoint as Reepd Core.

## Important

A small Transformer trained from scratch is useful for proving ownership of
the architecture and training pipeline, but matching frontier systems requires
exceptionally large datasets, specialised engineering, extensive GPU clusters,
and sustained research and evaluation. No training or deployment is performed
by committing these source files.
