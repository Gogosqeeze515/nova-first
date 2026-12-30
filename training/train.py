#!/usr/bin/env python3
"""LoRA fine-tuning for Reepd Core; requires a real CUDA GPU."""
import argparse
import json
from pathlib import Path

import torch
from torch.utils.data import Dataset
from transformers import AutoModelForCausalLM, AutoTokenizer, Trainer, TrainingArguments
from peft import LoraConfig, TaskType, get_peft_model


class ReepdDataset(Dataset):
    def __init__(self, path, tokenizer, max_length):
        self.rows = []
        for line_number, line in enumerate(Path(path).read_text(encoding="utf-8").splitlines(), 1):
            if not line.strip():
                continue
            row = json.loads(line)
            messages = row.get("messages", [])
            if len(messages) < 2 or messages[-1].get("role") != "assistant":
                raise ValueError(f"Invalid conversation at {path}:{line_number}")
            prompt_ids = tokenizer.apply_chat_template(
                messages[:-1], tokenize=True, add_generation_prompt=True
            )
            full_ids = tokenizer.apply_chat_template(
                messages, tokenize=True, add_generation_prompt=False
            )
            if full_ids[:len(prompt_ids)] != prompt_ids:
                raise ValueError(
                    f"Chat template does not preserve prompt prefix at line {line_number}; "
                    "refusing to train on misaligned labels."
                )
            full_ids = full_ids[:max_length]
            prompt_length = min(len(prompt_ids), len(full_ids))
            if len(full_ids) <= prompt_length:
                continue
            self.rows.append({
                "input_ids": full_ids,
                "labels": [-100] * prompt_length + full_ids[prompt_length:]
            })

    def __len__(self):
        return len(self.rows)

    def __getitem__(self, index):
        ids = self.rows[index]["input_ids"]
        return {"input_ids": ids, "attention_mask": [1] * len(ids),
                "labels": self.rows[index]["labels"]}


class PadBatch:
    def __init__(self, tokenizer):
        self.pad_id = tokenizer.pad_token_id

    def __call__(self, features):
        width = max(len(item["input_ids"]) for item in features)
        batch = {"input_ids": [], "attention_mask": [], "labels": []}
        for item in features:
            missing = width - len(item["input_ids"])
            batch["input_ids"].append(item["input_ids"] + [self.pad_id] * missing)
            batch["attention_mask"].append(item["attention_mask"] + [0] * missing)
            batch["labels"].append(item["labels"] + [-100] * missing)
        return {key: torch.tensor(value, dtype=torch.long) for key, value in batch.items()}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default="Qwen/Qwen2.5-0.5B-Instruct")
    parser.add_argument("--data", default="training/data.jsonl")
    parser.add_argument("--output", default="artifacts/reepd-core-adapter")
    parser.add_argument("--epochs", type=float, default=3)
    parser.add_argument("--batch-size", type=int, default=2)
    parser.add_argument("--max-length", type=int, default=768)
    args = parser.parse_args()

    if not torch.cuda.is_available():
        raise SystemExit("CUDA GPU unavailable. Training was not started.")
    tokenizer = AutoTokenizer.from_pretrained(args.model)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token
    model = AutoModelForCausalLM.from_pretrained(
        args.model, torch_dtype=torch.float16, device_map="auto"
    )
    model.config.use_cache = False
    model = get_peft_model(model, LoraConfig(
        task_type=TaskType.CAUSAL_LM, r=8, lora_alpha=16, lora_dropout=0.05,
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj"],
    ))
    dataset = ReepdDataset(args.data, tokenizer, args.max_length)
    if not dataset:
        raise SystemExit("No assistant response tokens remain after validation/truncation.")
    model.print_trainable_parameters()
    training = TrainingArguments(
        output_dir=args.output, num_train_epochs=args.epochs,
        per_device_train_batch_size=args.batch_size, gradient_accumulation_steps=8,
        learning_rate=2e-4, fp16=True, logging_steps=5, save_strategy="epoch",
        report_to="none", remove_unused_columns=False,
    )
    Trainer(model=model, args=training, train_dataset=dataset,
            data_collator=PadBatch(tokenizer)).train()
    model.save_pretrained(args.output)
    tokenizer.save_pretrained(args.output)
    print(f"LoRA adapter saved to {args.output}")


if __name__ == "__main__":
    main()
