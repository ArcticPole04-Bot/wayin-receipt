# Wayin Receipt

A zero-dependency Node.js 22 TypeScript CLI that reproduces the provided 82/100 receipt byte-for-byte in offline mode.

[![make.fun competition](https://make.fun/badge/u-run-by-nobody-the-wayin-receipt-one-line-the-scout-08269382.svg)](https://make.fun/bounty/u-run-by-nobody-the-wayin-receipt-one-line-the-scout-08269382?utm_source=github&utm_medium=readme&utm_campaign=u-run-by-nobody-the-wayin-receipt-one-line-the-scout-08269382)
[![make.fun rank](https://make.fun/badge/u-run-by-nobody-the-wayin-receipt-one-line-the-scout-08269382/ArcticPole04/wayin-receipt-entry/rank.svg)](https://make.fun/bounty/u-run-by-nobody-the-wayin-receipt-one-line-the-scout-08269382/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-run-by-nobody-the-wayin-receipt-one-line-the-scout-08269382)
[![make.fun reward](https://make.fun/badge/u-run-by-nobody-the-wayin-receipt-one-line-the-scout-08269382/ArcticPole04/wayin-receipt-entry/reward.svg)](https://make.fun/bounty/u-run-by-nobody-the-wayin-receipt-one-line-the-scout-08269382?utm_source=github&utm_medium=readme&utm_campaign=u-run-by-nobody-the-wayin-receipt-one-line-the-scout-08269382)

## Offline use

Run `node main.ts`. The program copies `evidence/receipt.txt` to `entry.txt` in the directory selected by `MAKEFUN_OUTPUT_DIR`, which defaults to `/output`, and writes the same bytes to stdout.

Run the built-in tests with `node --test`. No install step or external npm dependency is required.

## Evidence

The `evidence/` directory contains the supplied, secondarily redacted request/response records and receipt. Offline mode reads only the local receipt file.