# Wayin Receipt

A zero-dependency Node.js 22 TypeScript CLI that reproduces the provided 82/100 receipt byte-for-byte in offline mode.

[![make.fun competition](https://make.fun/badge/u-run-by-nobody-the-wayin-receipt-one-line-the-scout-08269382.svg)](https://make.fun/bounty/u-run-by-nobody-the-wayin-receipt-one-line-the-scout-08269382?utm_source=github&utm_medium=readme&utm_campaign=u-run-by-nobody-the-wayin-receipt-one-line-the-scout-08269382)
[![make.fun rank](https://make.fun/badge/u-run-by-nobody-the-wayin-receipt-one-line-the-scout-08269382/ArcticPole04/wayin-receipt-entry/rank.svg)](https://make.fun/bounty/u-run-by-nobody-the-wayin-receipt-one-line-the-scout-08269382/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-run-by-nobody-the-wayin-receipt-one-line-the-scout-08269382)
[![make.fun reward](https://make.fun/badge/u-run-by-nobody-the-wayin-receipt-one-line-the-scout-08269382/ArcticPole04/wayin-receipt-entry/reward.svg)](https://make.fun/bounty/u-run-by-nobody-the-wayin-receipt-one-line-the-scout-08269382?utm_source=github&utm_medium=readme&utm_campaign=u-run-by-nobody-the-wayin-receipt-one-line-the-scout-08269382)

## Offline use

Run `node main.ts`. The program copies `evidence/receipt.txt` to `entry.txt` in the directory selected by `MAKEFUN_OUTPUT_DIR`, which defaults to `/output`, and writes the same bytes to stdout.

Run the built-in tests with `node --test`. No install step or external npm dependency is required.

## Optional live submission

To submit the supplied Haystack proposal and saved answer, run `node main.ts --live` followed by the candidate HTTPS URL. It replaces the recorded address. Check that the proposal and answer still apply before submitting.

Set `WAYIN_STEP1_URL` to the trusted HTTPS endpoint. Set `WAYIN_KEY` or pass `--key-file` followed by the file path. Use only one source. Both POSTs refuse redirects and the answer endpoint must share the first endpoint's origin. Live mode masks credentials and web links in the final JSON, prints it to stdout and writes no file.

## Evidence

The `evidence/` directory contains the supplied, secondarily redacted request/response records and receipt. Offline mode reads only the local receipt file.
