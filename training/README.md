# Reepd Core model training

This folder contains an initial, reproducible instruction-tuning pipeline for a small Reepd-specialised model.

## Model and method

- Base: `Qwen/Qwen2.5-0.5B-Instruct` (open-weight model; review its model-card licence and terms before redistribution).
- Method: supervised fine-tuning with LoRA adapters. This adapts an existing model; it is not pretraining a large language model from scratch.
- Starter data: `data.jsonl`, a small original set of software-development and AI-reliability examples. It is a smoke-test seed, not a production-quality dataset.
- Output: `artifacts/reepd-core-adapter`.

## Run on a CUDA GPU

Use Python 3.10+ with a CUDA-enabled PyTorch installation. Install the matching PyTorch build for the machine first, then:

```bash
pip install -r training/requirements.txt
python training/train.py --epochs 3 --batch-size 2
```

A Colab T4 can be used for an initial experiment. The script deliberately stops if CUDA is unavailable. Increase and review the dataset before treating the adapter as useful. Keep evaluation examples separate from training data.

## Before production

1. Expand the training corpus with original or appropriately licensed examples.
2. Create a held-out evaluation set and compare the base model with the adapter.
3. Test safety, factuality, coding correctness, latency, and memory use.
4. Publish the adapter to private or approved model storage.
5. Serve it behind an authenticated inference endpoint compatible with Reepd's chat-completions gateway.
6. Configure the Worker server-side inference URL and model ID; never put provider credentials in the website.

No trained weights are included in this repository. Training must be run on actual GPU infrastructure before this model can be called trained or deployed.
