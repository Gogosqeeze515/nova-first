# Reepd Core

This is Reepd's own fine-tuning pipeline. It adapts an existing open-weight model with LoRA; it does not train a frontier model from scratch.

- Base model: `Qwen/Qwen2.5-0.5B-Instruct`
- Training method: supervised fine-tuning with LoRA
- Dataset: original Reepd software-development and AI-reliability examples in `data.jsonl`
- Output: `artifacts/reepd-core-adapter`

## Run

Use Python 3.10+ and a CUDA-enabled GPU (for example, a Colab T4). Install a PyTorch build matching the GPU runtime, then:

```bash
pip install -r training/requirements.txt
python training/train.py --epochs 3 --batch-size 2
```

The script stops when CUDA is unavailable. It also checks that the chat template preserves the prompt prefix before masking prompt tokens, so it will fail rather than silently train on misaligned labels.

## Release requirements

Expand and review the dataset, add a held-out evaluation set, compare the base model and adapter, check the base model's licence, and test quality and safety before deployment. The resulting adapter must be uploaded to approved model storage and served behind an authenticated OpenAI-compatible inference endpoint. Configure the Worker with `REEPD_INFERENCE_URL` and `REEPD_FREE_MODEL_ID`.

No trained weights are committed here. This pipeline is source code, not evidence that a training run has completed.
