# Reepd model workshop

This directory contains local-only workflows for creating a Reepd derivative
from open-weight checkpoints. It does not call hosted model APIs or place
model weights in the website repository.

## Recommended first experiment: teacher distillation

Use one general-purpose teacher and one coding specialist to teach a smaller
student. This combines capabilities through reviewed training examples rather
than averaging unrelated model weights.

Suggested starting candidates (both model cards currently identify Apache
2.0 licensing; re-check the exact revisions and licence files before use):

- General/reasoning teacher: [Qwen3-8B](https://huggingface.co/Qwen/Qwen3-8B)
- Coding teacher: [Qwen2.5-Coder-7B-Instruct](https://huggingface.co/Qwen/Qwen2.5-Coder-7B-Instruct)
- Reepd student/base: [Qwen3-4B](https://huggingface.co/Qwen/Qwen3-4B)

These are research candidates, not a claim that they have been merged or
benchmarked. The teacher models are separate architectures/generations, so
this recipe uses their outputs for distillation; it does not merge their
weight tensors. Keep the source model cards, exact revisions, licence texts,
and attribution notices with the resulting artefact.

## Prepare the local checkpoints

Install the libraries in a dedicated Python environment:

```bash
pip install torch transformers accelerate mergekit
```

Download the models to local directories (this requires substantial disk
space and network access):

```bash
hf download Qwen/Qwen3-8B --local-dir models/qwen3-8b
hf download Qwen/Qwen2.5-Coder-7B-Instruct --local-dir models/qwen2.5-coder-7b
hf download Qwen/Qwen3-4B --local-dir models/qwen3-4b
```

Create `data/prompts.jsonl` with curated prompts, one per line:

```json
{"prompt":"Explain a difficult concept clearly, with a short example."}
{"prompt":"Find and fix the bug in this short Python function: ..."}
{"prompt":"Compare two possible approaches to a small software design problem."}
```

Use prompts and datasets that you have permission to use. Do not include
private user conversations or sensitive personal information.

## Generate teacher answers and train Reepd

```bash
python foundation/distill.py \
  --teachers models/qwen3-8b,models/qwen2.5-coder-7b \
  --student models/qwen3-4b \
  --prompts data/prompts.jsonl \
  --out artifacts/reepd-distilled
```

The script applies each model's chat template where available, generates
teacher responses locally, masks prompt tokens from the training loss, and
fine-tunes the student. It is a baseline full-parameter training run and may
require a capable GPU with substantial memory. Review and filter teacher
responses for correctness, code quality, duplication, privacy, safety and
licence compliance before training. Synthetic teacher output is not
automatically accurate.

## Optional weight merging

Weight merging is a different technique. It is only appropriate when source
checkpoints have compatible architectures, tensor layouts and related
training lineage. SLERP is a two-model method; for several compatible
specialists, MergeKit also documents methods such as TIES. Do not attempt to
merge the Qwen3 and Qwen2.5-Coder candidates above directly.

For two compatible local checkpoints:

```bash
python foundation/merge_models.py \
  --base /models/compatible-base \
  --specialist /models/compatible-finetune \
  --weight 0.5 \
  --out artifacts/reepd-merged
```

The script checks selected architecture fields before calling MergeKit. That
check is a guardrail, not proof that a merge will be useful or valid.

## Evaluate before connecting the website

1. Keep a held-out test set that is never used for training.
2. Compare the student before and after distillation, and compare both
   teachers on the same prompts.
3. Measure reasoning, coding, instruction following, factuality, safety,
   latency and memory use.
4. Review licence obligations and preserve model provenance.
5. Serve the approved checkpoint behind a secured OpenAI-compatible
   `/v1/chat/completions` endpoint.
6. Configure `REEPD_INFERENCE_URL` and the appropriate
   `REEPD_FREE_MODEL_ID`, `REEPD_PLUS_MODEL_ID` and
   `REEPD_PRO_MODEL_ID` Worker variables.

The static website and GitHub Pages cannot train or host a multi-billion
parameter model. The website can use the resulting Reepd checkpoint only
after a separate inference server is provisioned and configured.

## Current status

These files are the training pipeline, not trained weights. No source model
checkpoints were downloaded, no merge or training job was run, and no
production model was deployed by this repository update. A real training run
requires the checkpoint files, curated data and suitable GPU compute.

## Reviewed starter corpus (not trained checkpoints)

`data/starter-train.jsonl` contains 33 original, curated examples covering general explanation, arithmetic/reasoning, coding, instruction following, and honest/safe handling of uncertainty. `data/starter-eval.jsonl` contains 12 distinct held-out prompts with expected answers or grading criteria. Never include the evaluation rows in training. This small starter corpus is a smoke-test dataset, not sufficient to create a broadly capable model. Expand and verify the corpus before a real deployment; do not use private user conversations as training data.

On a machine with suitable GPU compute and three separately licensed local checkpoint directories, run supervised fine-tuning for each tier separately:

```bash
python foundation/distill.py --student models/reepd-free-base --reuse-teacher-data --teacher-data foundation/data/starter-train.jsonl --out artifacts/reepd-free
python foundation/distill.py --student models/reepd-plus-base --reuse-teacher-data --teacher-data foundation/data/starter-train.jsonl --out artifacts/reepd-plus
python foundation/distill.py --student models/reepd-pro-base --reuse-teacher-data --teacher-data foundation/data/starter-train.jsonl --out artifacts/reepd-pro
```

These commands require the actual checkpoint directories and sufficient GPU memory; the directories are placeholders, not available weights. Evaluate each model before and after training on the held-out prompts and broader relevant benchmarks. Only deploy after validation. No model weights were trained or served by adding this dataset.
