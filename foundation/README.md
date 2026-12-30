# Reepd model workshop

This directory contains local-only workflows for creating a Reepd derivative
from open-weight checkpoints. It does not download models, call hosted model
APIs, or include model weights in Git.

## 1. Choose legally usable models

Choose a base checkpoint and a specialist checkpoint whose licences permit
your intended training, modification and redistribution. Record the exact
model revisions, licences, provenance, and any use restrictions. Never assume
that an openly downloadable model is commercially redistributable.

For weight merging, both checkpoints must have compatible architectures and
matching tensor layouts. Similar names or parameter counts are not enough.
The merge script checks core architecture fields before running MergeKit.

## 2. Merge compatible weights

Install dependencies in a dedicated Python environment:

```bash
pip install torch transformers mergekit
```

Place both checkpoints on disk, then run:

```bash
python foundation/merge_models.py \
  --base /models/base-instruct \
  --specialist /models/coding-instruct \
  --weight 0.5 \
  --out artifacts/reepd-merged
```

The result is a merged checkpoint, not proof that capabilities improved.
SLERP is not valid for arbitrary unrelated architectures. Evaluate the merged
checkpoint against each source model and the base before keeping it.

## 3. Distil useful behaviour from multiple local teachers

Prepare a JSONL prompt file, one JSON object per line:

```json
{"prompt":"Explain recursion with a short example."}
{"prompt":"Write a Python function that checks whether a string is a palindrome."}
```

Install the training dependencies:

```bash
pip install torch transformers
```

Run local teachers to create responses, then fine-tune a local student:

```bash
python foundation/distill.py \
  --teachers /models/reasoning-teacher,/models/coding-teacher \
  --student /models/student-base \
  --prompts data/prompts.jsonl \
  --out artifacts/reepd-distilled
```

Teacher outputs are synthetic training data, not automatically correct. Review
and filter them for factuality, code quality, privacy, safety, duplication and
licence compliance. The starter script performs full-parameter supervised
fine-tuning; it can require substantial GPU memory. It is a baseline, not a
production training recipe.

## 4. Evaluate and serve

Do not point the production Worker at a checkpoint just because merging or
training completed. First:
- preserve a held-out evaluation set not used in training;
- compare base, specialist, merged and distilled checkpoints on the same tests;
- measure reasoning, coding, instruction following, factuality, latency and
  safety;
- inspect generated data for memorisation and private information;
- confirm licence obligations for the combined model and its outputs;
- serve the selected checkpoint behind a secured OpenAI-compatible inference
  endpoint, then configure `REEPD_INFERENCE_URL` and the appropriate
  `REEPD_*_MODEL_ID` Worker variables.

## What has and has not happened

The scripts are committed source code only. No source model checkpoints have
been supplied, no merge or training run has occurred, and no trained Reepd
weights exist yet. A real model run requires licensed checkpoint files,
curated prompts/data, and suitable compute. Never describe the current
checkpoint as a frontier model or as already trained.
