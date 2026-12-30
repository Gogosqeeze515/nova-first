#!/usr/bin/env python3
"""Fine-tune a small open-weight instruction model for Reepd.

Designed for a CUDA GPU (e.g. a Colab T4). This creates a LoRA adapter;
it does not train a frontier model from scratch.
"""
import argparse
import json
from pathlib import Path

import torch
from torch.utils.data import Dataset
from transformers import (
    AutoModelForCausalLM,
    AutoTokenizer,
    Trainer,
    TrainingArguments,
)
from peft import LoraConfig, get_peft_model, TaskType


class ReepdDataset(Dataset):
    def __init__(self, path, tokenizer, max_length):
        self.rows = [json.loads(line) for line in Path(path).read_text().splitlines() if line.strip()]
        self.tokenizer = tokenizer
        self.max_length = max_length

    def __len__(self):
        return len(self.rows)

    def __getitem__(self, index):
        row = self.rows[index]
        prompt = self.tokenizer.apply_chat_template(
            row["messages"][:-1], tokenize=False, add_generation_prompt=True
        )
        answer = self.tokenizer.apply_chat_template(
            row["messages"], tokenize=False, add_generation_prompt=False
        )
        prompt_ids = self.tokenizer(prompt, add_special_tokens=False)["input_ids"]
        full = self.tokenizer(
            answer, add_special_tokens=False, truncation=True, max_length=self.max_length
        )["input_ids"]
        # Mask prompt tokens: loss is calculated only on the assistant response.
        boundary = min(len(prompt_ids), len(full))
        labels = [-100] * boundary + full[boundary:]
        return {"input_ids": full, "attention_mask": [1] * len(full), "labels": labels}


class PadBatch:
    def __init__(self, tokenizer):
        self.pad = tokenizer.pad_token_id

    def __call__(self, features):
        width = max(len(x["input_ids"]) for x in features)
        ids, masks, labels = [], [], []
        for item in features:
            n = width - len(item["input_ids"])
            ids.append(item["input_ids"] + [self.pad] * n)
            masks.append(item["attention_mask"] + [0] * n)
            labels.append(item["labels"] + [-100] * n)
        return {
            "input_ids": torch.tensor(ids),
            "attention_mask": torch.tensor(masks),
            "labels": torch.tensor(labels),
        }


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
        raise SystemExit("A CUDA GPU is required for this training run. No training was started.")
    tokenizer = AutoTokenizer.from_pretrained(args.model)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token
    model = AutoModelForCausalLM.from_pretrained(
        args.model, torch_dtype=torch.float16, device_map="auto"
    )
    model.config.use_cache = False
    model = get_peft_model(model, LoraConfig(
        task_type=TaskType.CAUSAL_LM,
        r=8, lora_alpha=16, lora_dropout=0.05,
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj"],
    ))
    model.print_trainable_parameters()
    dataset = ReepdDataset(args.data, tokenizer, args.max_length)
    if not dataset:
        raise SystemExit("Training dataset is empty.")
    training = TrainingArguments(
        output_dir=args.output,
        num_train_epochs=args.epochs,
        per_device_train_batch_size=args.batch_size,
        gradient_accumulation_steps=8,
        learning_rate=2e-4,
        fp16=True,
        logging_steps=5,
        save_strategy="epoch",
        report_to="none",
        remove_unused_columns=False,
    )
    trainer = Trainer(
        model=model, args=training, train_dataset=dataset,
        data_collator=PadBatch(tokenizer),
    )
    trainer.train()
    model.save_pretrained(args.output)
    tokenizer.save_pretrained(args.output)
    print(f"Adapter saved to {args.output}")


if __name__ == "__main__":
    main()
