"""Generate a local teacher dataset and fine-tune a Reepd student checkpoint.

All teacher and student checkpoints are loaded from local directories. The
script never calls a hosted inference API. Use only checkpoints and prompts
you are permitted to use, and review generated examples before deployment.
"""
import argparse
import json
from pathlib import Path

import torch
from torch.utils.data import Dataset
from transformers import (AutoModelForCausalLM, AutoTokenizer, Trainer,
                          TrainingArguments)


def read_prompts(path):
    rows = []
    with open(path, encoding="utf-8") as handle:
        for line_number, line in enumerate(handle, 1):
            if not line.strip():
                continue
            item = json.loads(line)
            prompt = item.get("prompt")
            if not isinstance(prompt, str) or not prompt.strip():
                raise ValueError(f"Line {line_number} needs a non-empty 'prompt' string")
            rows.append(prompt.strip())
    if not rows:
        raise SystemExit("Prompt file is empty")
    return rows


def generate_teacher_data(teacher_paths, prompts, output, max_new_tokens):
    output.parent.mkdir(parents=True, exist_ok=True)
    count = 0
    with output.open("w", encoding="utf-8") as sink:
        for teacher_path in teacher_paths:
            tokenizer = AutoTokenizer.from_pretrained(teacher_path, local_files_only=True, trust_remote_code=False)
            if tokenizer.pad_token is None:
                tokenizer.pad_token = tokenizer.eos_token
            model = AutoModelForCausalLM.from_pretrained(
                teacher_path, local_files_only=True, torch_dtype="auto",
                device_map="auto", trust_remote_code=False
            )
            model.eval()
            for prompt in prompts:
                encoded = tokenizer(prompt, return_tensors="pt")
                encoded = {k: v.to(model.device) for k, v in encoded.items()}
                with torch.inference_mode():
                    generated = model.generate(
                        **encoded, max_new_tokens=max_new_tokens,
                        do_sample=False, pad_token_id=tokenizer.pad_token_id
                    )
                completion = tokenizer.decode(
                    generated[0, encoded["input_ids"].shape[1]:],
                    skip_special_tokens=True
                ).strip()
                if completion:
                    sink.write(json.dumps({"prompt": prompt, "completion": completion,
                                           "teacher": Path(teacher_path).name}, ensure_ascii=False) + "\n")
                    count += 1
            del model
            if torch.cuda.is_available():
                torch.cuda.empty_cache()
    return count


class DistillationDataset(Dataset):
    def __init__(self, rows, tokenizer, max_length):
        self.items = []
        for row in rows:
            prompt = row["prompt"]
            completion = row["completion"]
            prefix = tokenizer(prompt, add_special_tokens=True)["input_ids"]
            full = tokenizer(prompt + completion, add_special_tokens=True,
                             truncation=True, max_length=max_length)["input_ids"]
            if len(full) <= len(prefix):
                continue
            labels = full.copy()
            labels[:min(len(prefix), len(labels))] = [-100] * min(len(prefix), len(labels))
            self.items.append({"input_ids": full, "attention_mask": [1] * len(full), "labels": labels})

    def __len__(self):
        return len(self.items)

    def __getitem__(self, index):
        return self.items[index]


class PadBatch:
    def __init__(self, tokenizer):
        self.tokenizer = tokenizer

    def __call__(self, features):
        max_len = max(len(x["input_ids"]) for x in features)
        pad_id = self.tokenizer.pad_token_id
        batch = {"input_ids": [], "attention_mask": [], "labels": []}
        for item in features:
            pad = max_len - len(item["input_ids"])
            batch["input_ids"].append(item["input_ids"] + [pad_id] * pad)
            batch["attention_mask"].append(item["attention_mask"] + [0] * pad)
            batch["labels"].append(item["labels"] + [-100] * pad)
        return {key: torch.tensor(value, dtype=torch.long) for key, value in batch.items()}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--teachers", required=True, help="Comma-separated local teacher checkpoint directories")
    parser.add_argument("--student", required=True, help="Local student/base checkpoint directory")
    parser.add_argument("--prompts", required=True, help="JSONL file with one {'prompt': '...'} per line")
    parser.add_argument("--out", default="artifacts/reepd-distilled")
    parser.add_argument("--teacher-data", default="data/generated/teacher-responses.jsonl")
    parser.add_argument("--max-new-tokens", type=int, default=512)
    parser.add_argument("--max-length", type=int, default=2048)
    parser.add_argument("--epochs", type=float, default=1)
    parser.add_argument("--batch-size", type=int, default=1)
    parser.add_argument("--learning-rate", type=float, default=2e-5)
    parser.add_argument("--reuse-teacher-data", action="store_true")
    args = parser.parse_args()

    teacher_paths = [x.strip() for x in args.teachers.split(",") if x.strip()]
    prompts = read_prompts(args.prompts)
    teacher_data = Path(args.teacher_data)
    if not args.reuse_teacher_data:
        total = generate_teacher_data(teacher_paths, prompts, teacher_data, args.max_new_tokens)
        print(f"Generated {total} teacher examples from {len(teacher_paths)} local teacher(s)")
    if not teacher_data.is_file():
        raise SystemExit(f"Teacher dataset not found: {teacher_data}")
    rows = [json.loads(line) for line in teacher_data.read_text(encoding="utf-8").splitlines() if line.strip()]
    tokenizer = AutoTokenizer.from_pretrained(args.student, local_files_only=True, trust_remote_code=False)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token
    model = AutoModelForCausalLM.from_pretrained(
        args.student, local_files_only=True, torch_dtype="auto", trust_remote_code=False
    )
    dataset = DistillationDataset(rows, tokenizer, args.max_length)
    if not len(dataset):
        raise SystemExit("No usable teacher examples. Check the prompts and student tokenizer.")
    training = TrainingArguments(
        output_dir=args.out, num_train_epochs=args.epochs,
        per_device_train_batch_size=args.batch_size,
        learning_rate=args.learning_rate, logging_steps=10,
        save_strategy="epoch", report_to="none",
        fp16=torch.cuda.is_available(), remove_unused_columns=False
    )
    trainer = Trainer(model=model, args=training, train_dataset=dataset,
                      data_collator=PadBatch(tokenizer))
    trainer.train()
    trainer.save_model(args.out)
    tokenizer.save_pretrained(args.out)
    print(f"Distilled student checkpoint saved to {args.out}")
    print("This is a training artefact, not production-approved until reviewed and benchmarked.")


if __name__ == "__main__":
    main()
