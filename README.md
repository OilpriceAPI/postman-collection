# OilPriceAPI Postman Collection & OpenAPI 3.1 Quickstart

Official Postman Collection v2.1, Environment template, and OpenAPI 3.1 specification for **[OilPriceAPI](https://www.oilpriceapi.com)** — complete with automated `pm.test(...)` scripts for response freshness, `ETag` / `304` conditional polling, freight fuel surcharge validation, and **Ed25519 cryptographic receipt verification**.

## Run in Postman (30-Second Quickstart)

### Option 1 — Import Directly from GitHub Raw URLs

1. Open Postman and click **Import**.
2. Paste the raw collection URL:
   ```text
   https://raw.githubusercontent.com/OilpriceAPI/postman-collection/main/collections/OilPriceAPI.postman_collection.json
   ```
3. Import the environment template:
   ```text
   https://raw.githubusercontent.com/OilpriceAPI/postman-collection/main/environments/OilPriceAPI.postman_environment.json
   ```
4. Select **OilPriceAPI Production** in the top-right environment dropdown.
5. Open the **Keyless Demo** folder and click **Send** — no API key required!
6. When ready for authenticated endpoints, paste your free API key from [oilpriceapi.com/signup](https://www.oilpriceapi.com/signup) into the `OILPRICEAPI_KEY` environment variable (leave the repo file blank — never commit real keys).

### Option 2 — Import the OpenAPI 3.1 Specification

Import `openapi/oilpriceapi-quickstart.openapi.json` into Postman, Insomnia, Swagger UI, or Scalar:

```text
https://raw.githubusercontent.com/OilpriceAPI/postman-collection/main/openapi/oilpriceapi-quickstart.openapi.json
```

The complete upstream OpenAPI specification is always live at `https://api.oilpriceapi.com/openapi.json`.

## Included Folders

| Folder | Endpoints Covered | Built-in `pm.test(...)` Checks |
| --- | --- | --- |
| **Keyless Demo** | `GET /v1/demo/prices`, `GET /v1/demo/prices/BRENT_CRUDE_USD`, `GET /v1/demo/prices/DIESEL_RETAIL_USD`, conditional `If-None-Match` (`304`) | HTTP 200/304, freshness (`updated_at`, `observed_at`, `stale`), `ETag` capture, `X-OilPriceAPI-Signature` format |
| **Latest & Batch Prices** | `GET /v1/prices/latest`, multi-code `partial=true`, `POST /v1/prices/batch` | HTTP 200, non-empty prices, freshness metadata, receipt capture |
| **Historical (`as_of`)** | `GET /v1/prices/historical` with point-in-time `as_of` and `past=30d` | HTTP 200, paginated historical array |
| **US Diesel & Fuel Surcharge** | `GET /v1/diesel-prices`, `GET /v1/fuel-surcharge/calculate` (`percent` & `per_mile`), `GET /v1/fuel-surcharge` | Non-negative surcharge `%` and `$/mile`, DOE diesel freshness, receipt capture |
| **Bunker & Marine** | `GET /v1/prices/marine-fuels/latest`, `GET /v1/marine-ports` | HTTP 200, port & marine fuel grade structure |
| **Futures** | `GET /v1/futures/brent`, `/v1/futures/wti`, `/v1/futures/natural-gas` | HTTP 200, curve payload & freshness |
| **Well Production & Drilling** | `GET /v1/well-production/summary`, `/v1/well-production/states`, `/v1/drilling-intelligence/latest` | HTTP 200, summary & state payloads |
| **Cryptographic Verification** | `GET /.well-known/jwks.json`, `POST /v1/verify` | Active `OKP`/`Ed25519`/`EdDSA` public key check, stateless signature verification verdict |

## End-to-End Ed25519 Receipt Verification Flow

Every signed OilPriceAPI response automatically saves `X-OilPriceAPI-Signature`, `X-OilPriceAPI-Signature-Timestamp`, `X-OilPriceAPI-Content-SHA256`, and the raw body into collection variables via the collection-level test script.

1. Run any signed endpoint (for example **Latest & Batch Prices → Get Latest Price**).
2. Run **Cryptographic Verification → Get Ed25519 Public JWKS** to inspect OilPriceAPI's live Ed25519 public key.
3. Run **Cryptographic Verification → Verify Ed25519 Price Receipt (`POST /v1/verify`)** to verify the captured receipt against the canonical `${timestamp}.${content_sha256_hex}` message.

## Run with Newman CLI (Keyless Demo + Verification)

```bash
npx newman run collections/OilPriceAPI.postman_collection.json \
  -e environments/OilPriceAPI.postman_environment.json \
  --folder "Keyless Demo" \
  --folder "Cryptographic Verification"
```

## Validation & Tests

```bash
npm test
```

## License

MIT © 2026 Metiri Labs LLC
