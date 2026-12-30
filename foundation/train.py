"""Pretrain Reepd Seed from scratch on a locally prepared UTF-8 text corpus.

Corpus format: one or more .txt files in --data-dir. The script uses byte
tokens (0..255), so it has no pretrained tokenizer or model dependency.
"""
import argparse
import glob
import math
import os
import torch
from model import Config, ReepdSeed

def load_corpus(directory):
    paths = sorted(glob.glob(os.path.join(directory, "**", "*.txt"), recursive=True))
    if not paths:
        raise SystemExit(f"No .txt training files found under {directory}")
    chunks = []
    for path in paths:
        with open(path, "rb") as handle:
            chunks.append(handle.read())
    data = b"\n".join(chunks)
    if len(data) < 10000:
        raise SystemExit("Corpus is too small for meaningful pretraining; provide a substantially larger curated dataset.")
    return torch.tensor(list(data), dtype=torch.long)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data-dir", required=True)
    parser.add_argument("--out", default="checkpoints/reepd-seed.pt")
    parser.add_argument("--steps", type=int, default=10000)
    parser.add_argument("--batch-size", type=int, default=8)
    parser.add_argument("--context", type=int, default=1024)
    parser.add_argument("--layers", type=int, default=12)
    parser.add_argument("--heads", type=int, default=12)
    parser.add_argument("--width", type=int, default=768)
    parser.add_argument("--lr", type=float, default=3e-4)
    args = parser.parse_args()

    if args.steps < 1 or args.batch_size < 1:
        raise SystemExit("steps and batch-size must be positive")
    device = "cuda" if torch.cuda.is_available() else "cpu"
    data = load_corpus(args.data_dir)
    cfg = Config(context_length=args.context, layers=args.layers,
                 heads=args.heads, width=args.width)
    model = ReepdSeed(cfg).to(device)
    optimiser = torch.optim.AdamW(model.parameters(), lr=args.lr, betas=(0.9, 0.95))
    scaler = torch.amp.GradScaler("cuda", enabled=device == "cuda")
    model.train()

    print(f"Device: {device}; corpus bytes: {len(data):,}")
    print(f"Parameters: {sum(p.numel() for p in model.parameters()):,}")
    for step in range(1, args.steps + 1):
        starts = torch.randint(0, len(data) - args.context - 1, (args.batch_size,))
        batch = torch.stack([data[i:i + args.context + 1] for i in starts]).to(device)
        x, y = batch[:, :-1], batch[:, 1:]
        optimiser.zero_grad(set_to_none=True)
        with torch.autocast(device_type=device, dtype=torch.float16, enabled=device == "cuda"):
            _, loss = model(x, y)
        scaler.scale(loss).backward()
        scaler.unscale_(optimiser)
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        scaler.step(optimiser)
        scaler.update()
        if step == 1 or step % 100 == 0:
            print(f"step {step}/{args.steps} loss={loss.item():.4f}")
        if step % 1000 == 0:
            os.makedirs(os.path.dirname(args.out) or ".", exist_ok=True)
            torch.save({"config": cfg.__dict__, "model": model.state_dict(),
                        "step": step}, args.out)
    os.makedirs(os.path.dirname(args.out) or ".", exist_ok=True)
    torch.save({"config": cfg.__dict__, "model": model.state_dict(),
                "step": args.steps}, args.out)
    print(f"Saved checkpoint: {args.out}")

if __name__ == "__main__":
    main()
