---
name: "IDX-exchange"
description: "Fetch live IDX stock market data from Arjum: prices, movers, screener, analysis, broker flow, history, financials, ownership. Read only, quota aware, key kept out of files."
---

# IDX-exchange

## When to use

- The user asks for IDX stock market data: a price, a mover list, a screener result, an analysis, broker flow, price history, a financial statement, or ownership data.
- Use for the weekly Visi 55 watch (IHSG price plus daily movers) and for single stock research.
- Do not use for buy or sell advice. This skill shows data. The user decides.
- Do not use for data outside IDX. This skill serves the Indonesia Stock Exchange only.

## First use: the key

1. Check saved keys first with `list_api_keys`. Look for `ARJUM_API_KEY`.
2. If the key is saved, use it. If not, do these steps in order:
   a. Send the user a message in their language: the skill needs an Arjum API key. Give a clickable link to arjum.com. Tell the user to open an account there and take the key from the Developer Dashboard.
   b. Call `request_api_key` with name `ARJUM_API_KEY`, title "API key Arjum for the IDX-exchange skill", placeholder "Paste the Arjum API key here", submit "Save key".
   c. After the key is saved, continue the job. If the user skips, stop with a clear message. Do not invent data.
3. Never ask for the key in chat. Never print the key. Never write the key in a file, a log, or a tool argument. The key stays in the key store.

## How to call

- Base address: arjum.com/api, over HTTPS. In the commands below, `$BASE` is the full HTTPS address for arjum.com/api. Set it in the same command.
- Auth: header `X-API-Key`. Read the key from its saved file:
  `curl -s -w "\nHTTP:%{http_code}\n" -H "X-API-Key: $(cat '<key-file>')" "$BASE/price/BBCA"`
  Replace `<key-file>` with the path from `list_api_keys`. The key value stays out of the transcript.
- All 20 endpoints use GET. No endpoint writes, sends, or charges. The skill is read only.
- Every response carries `_meta`. Read `_meta.biaya_kuota` (the quota cost of the call) and report it in each answer. Read `_meta.kolom_tidak_ada` for field names the API does not know. Read `_meta.gagal_detail` for codes that fail in a batch call.
- Quota: one quota unit per REST request. The daily quota resets at 00:00 WIB. A rejected call (bad key, quota out) costs no quota. A call with bad parameters (422) costs quota. So check parameters before you call.
- Response shapes below come from the Arjum docs. The live response is the truth. If a field name differs live, use the live name and fix this file.

## Endpoints

| Job | Call | Main parameters |
| --- | --- | --- |
| Screener now | GET /screener/latest | none |
| Stock analysis | GET /analysis/{code} | code: 4 letters, example BBCA |
| Broker summary | GET /broker-summary/{code} | start_date, end_date, net, broker_limit (default 20), level_limit (default 25), all_data, flow (all, F, D, N; default all) |
| Broker accumulation | GET /broker-accumulation/{code} | start_date, end_date, top, brokers, fields |
| Broker activity | GET /broker-activity/{broker} | broker: 2 to 3 letters; start_date, end_date, flow (all, F, D; default all), net (default true), limit, level_limit, all_data, sort, fields |
| Price history | GET /history/{code} | limit, frame, start_date, end_date, fields |
| Seasonality | GET /seasonal/{code} | fields |
| Market cap | GET /market-cap | page, per_page, date, codes, fields |
| Search stock | GET /search | q, fields |
| Server health | GET /health | none; needs no key |
| Financial statements | GET /financial-statements/{code} | report_type, period, limit, year, fields |
| Insider trades | GET /insiders/{code} | page, limit, action_type, fields |
| Done details | GET /done-details | code, date, page, per_page, fields |
| Batch prices | GET /price/list | codes, comma separated, 2 to 1000 codes; 1 quota per code |
| Daily movers | GET /movers | by (chg, value, lot, freq; default chg), n (1 to 20; default 10) |
| Live price | GET /price/{code} | code: a stock code or IHSG |
| Intraday chart | GET /chart/{code} | interval (stock: 60, 300, 900; IHSG: 15, 30, 60, 300, 900), limit (1 to 2000), date (optional) |
| Stock ownership | GET /ownership/stock | code, month, year |
| Investor ownership | GET /ownership/investor | name, month, year |
| High concentration ownership | GET /ownership/hsc | code, new_only, min_pct, max_pct, month, year, sort, limit, offset |

## Small defaults

- `history`: default limit 30, fields `date,close,change_pct,volume`. Max 100 without a clear user request. Limit 500 returns about 130 KB (about 32,000 tokens).
- `chart`: default limit 100. Max 500 without a clear user request.
- `price/list`: max 20 codes per call without a clear user request (20 quota).
- `financial-statements`: default one `report_type`. Use `all` only when the user asks for it. `all` costs 3 quota.
- `market-cap`: default per_page 20.
- `movers`: default n 10.
- `ownership/hsc`, `insiders`, `done-details`: default limit 20, page 1.
- `broker-summary`, `broker-accumulation`: default the last 30 days. Default broker_limit 10. Do not set `all_data` unless the user asks for it.
- Always send `fields` with the smallest set the job needs, on endpoints that take it. If the user asks for a large result, state the quota cost and the rough token size first, then ask for confirmation.
- For a watchlist, use `price/list`. Do not call the single price endpoint in a loop.

## Jobs

1. Weekly Visi 55 watch: `price/IHSG` plus `movers` (default chg, n 10) plus `screener/latest`. Three calls, small quota, no long history.
2. Research one stock: `search` (if the code is not known) then `analysis/{code}` then `broker-summary/{code}` (last 30 days) then `history/{code}` (limit 30, smallest fields). Add `financial-statements/{code}` with one report_type when the user asks for it.
3. Watchlist: `price/list` (max 20 codes). Analysis has no batch endpoint: call `analysis/{code}` one code at a time, only for the codes the user names.

## Errors

- 401: the key is missing or wrong. The API answers "API Key tidak valid." Ask for the key again with `request_api_key`. Do not retry the call.
- 422: bad parameters. The call still costs quota. Fix the parameters (4 letter code, date as YYYY-MM-DD, interval from the list) and call once more.
- 429 or quota out: stop. Report that the quota resets at 00:00 WIB. Do not retry.
- Batch call with some codes failed: return the codes that worked, list the failed codes from `_meta.gagal_detail`. Do not repeat the whole batch.
- Large response: show a short summary, report the size and the quota cost, and offer narrower `fields`.

## Verify

- After each call, check that the response has the fields the job needs. If a field is missing, read `_meta.kolom_tidak_ada`.
- The shapes in this file come from the Arjum docs and are not yet checked live. The first live use with a real key is the test: check each endpoint the job uses, and fix this file where the live response differs.
- Do not present a value the API did not return.

## Do not

- Do not give buy or sell advice.
- Do not store market data in the BINDER database. That is out of scope for version 1.
- Do not call an endpoint that writes, sends, or charges. None exists in this API.
- Do not put the key in chat, in a file, in a log, or in a tool argument outside the header form above.
