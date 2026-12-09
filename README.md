# via · trade via me

A broker is a link. Every buy or sell through `/v/<address>` pays that address 0.5% and the holders' vault 0.5%, **in the same transaction** (Jupiter route + two SOL transfers + a `via:fill:<broker>` memo). Direct trades pay the vault 0.5%.

Static pages + two Vercel functions. No database: the record (receipts, broker board, payouts) is read from the vault's history on Solana.

## Environment (add these in Vercel → Settings → Environment Variables)

| name | needed for | value |
|---|---|---|
| `VIA_VAULT` | trading | the holders' vault **address** (public). Fund it with ~0.002 SOL so small fees can land. |
| `RPC_URL` | recommended | your own Solana RPC (e.g. Helius). Without it, public RPCs are used. Holder payouts need `getProgramAccounts`, which public RPCs often refuse. |
| `VIA_MINT` | payouts | the $VIA mint, once it's live |
| `VIA_VAULT_KEY` | payouts | the vault's secret key (base58 or [bytes]). Only the payout function uses it. |
| `CRON_SECRET` | payouts | any long random string |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN` | optional | keeps a longer history than the last scan |

## Payouts every 5 minutes

Vercel Hobby crons run once a day, so use any external scheduler (cron-job.org, GitHub Actions) to call every 5 minutes:

`GET https://<site>/api/payout?key=<CRON_SECRET>` (or `Authorization: Bearer <CRON_SECRET>`)

Each round: read every $VIA holder, skip off-curve owners (pools, programs), split the vault minus a 0.003 SOL reserve pro rata, send in batches of 18 with a `via:payout:<round>` memo. Rounds under 0.01 SOL roll over.

## Signing

- Browser keys: WebCrypto Ed25519, kept in localStorage, transactions compiled by `assets/js/tx.js` and signed in the page.
- Wallets (Phantom, Solflare, Backpack): `/assets/vendor/web3.js` (proxied from jsDelivr by `vercel.json`) wraps the same bytes for `signTransaction`.
- Every trade is simulated through the relay before signing.

## Tests

`node test/api.test.js` (35) and `node test/site.js` (45, Playwright) run everything against a fake Solana + Jupiter that checks real ed25519 signatures.
