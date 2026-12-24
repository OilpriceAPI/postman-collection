import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

const collectionPath = resolve(rootDir, 'collections/OilPriceAPI.postman_collection.json');
const environmentPath = resolve(rootDir, 'environments/OilPriceAPI.postman_environment.json');
const openapiPath = resolve(rootDir, 'openapi/oilpriceapi-quickstart.openapi.json');

const collection = JSON.parse(readFileSync(collectionPath, 'utf8'));
const environment = JSON.parse(readFileSync(environmentPath, 'utf8'));
const openapi = JSON.parse(readFileSync(openapiPath, 'utf8'));

function flattenRequests(items, folderStack = []) {
  const results = [];
  for (const item of items) {
    if (Array.isArray(item.item)) {
      results.push(...flattenRequests(item.item, [...folderStack, item.name]));
    } else if (item.request) {
      results.push({ item, folderPath: folderStack.join(' / ') });
    }
  }
  return results;
}

function normalizePathForOpenApi(pathParts) {
  const joined = '/' + pathParts.join('/');
  if (/^\/v1\/demo\/prices\/[^/]+$/.test(joined)) {
    return '/v1/demo/prices/{code}';
  }
  return joined;
}

test('Postman collection matches v2.1.0 schema metadata and contains all 8 required folders', () => {
  assert.equal(
    collection.info.schema,
    'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  );
  assert.ok(collection.info.name && collection.info.name.includes('OilPriceAPI'));
  assert.ok(Array.isArray(collection.item));

  const folderNames = collection.item.map((f) => f.name);
  const expectedFolders = [
    'Keyless Demo',
    'Latest & Batch Prices',
    'Historical (as_of)',
    'US Diesel & Fuel Surcharge',
    'Bunker & Marine',
    'Futures',
    'Well Production & Drilling',
    'Cryptographic Verification',
  ];

  for (const folder of expectedFolders) {
    assert.ok(folderNames.includes(folder), `Missing required folder: ${folder}`);
  }
});

test('Every request has valid HTTP method, URL structure, pm.test assertions, and syntactically valid JS', () => {
  const requests = flattenRequests(collection.item);
  assert.ok(requests.length >= 18, `Expected at least 18 requests, found ${requests.length}`);

  // Validate collection-level event scripts
  for (const evt of collection.event ?? []) {
    const code = evt.script.exec.join('\n');
    assert.doesNotThrow(() => new Function('pm', 'console', code));
  }

  let totalPmTests = 0;
  for (const { item, folderPath } of requests) {
    const req = item.request;
    assert.ok(
      ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].includes(req.method),
      `Invalid HTTP method on ${folderPath} > ${item.name}`,
    );
    assert.ok(req.url?.raw?.startsWith('{{base_url}}/'), `Bad URL raw on ${item.name}`);
    assert.ok(Array.isArray(req.url.host) && req.url.host[0] === '{{base_url}}');
    assert.ok(Array.isArray(req.url.path) && req.url.path.length > 0);

    // Ensure every request has a test event with pm.test assertions
    const testEvent = (item.event ?? []).find((e) => e.listen === 'test');
    assert.ok(testEvent, `Missing test script on ${folderPath} > ${item.name}`);

    const testCode = testEvent.script.exec.join('\n');
    assert.match(testCode, /pm\.test\(/, `Missing pm.test() assertion on ${item.name}`);
    totalPmTests += (testCode.match(/pm\.test\(/g) || []).length;

    for (const evt of item.event ?? []) {
      const code = evt.script.exec.join('\n');
      assert.doesNotThrow(
        () => new Function('pm', 'console', code),
        `JS syntax error in ${evt.listen} script on ${item.name}`,
      );
    }

    // Validate JSON body if raw POST
    if (req.body?.mode === 'raw') {
      const sanitized = req.body.raw.replace(/\{\{[^}]+\}\}/g, 'placeholder');
      assert.doesNotThrow(
        () => JSON.parse(sanitized),
        `Invalid JSON request body on ${item.name}`,
      );
    }
  }

  assert.ok(totalPmTests >= 35, `Expected comprehensive pm.test assertions, got ${totalPmTests}`);
});

test('Collection verifies freshness, ETag, and X-OilPriceAPI-Signature headers across test scripts', () => {
  const raw = readFileSync(collectionPath, 'utf8');
  assert.match(raw, /ETag/);
  assert.match(raw, /If-None-Match/);
  assert.match(raw, /X-OilPriceAPI-Signature/);
  assert.match(raw, /X-OilPriceAPI-Signature-Timestamp/);
  assert.match(raw, /X-OilPriceAPI-Content-SHA256/);
  assert.match(raw, /X-OilPriceAPI-Billing-Status/);
  assert.match(raw, /credit_pack_checkout_url/);
  assert.match(raw, /\/\.well-known\/jwks\.json/);
  assert.match(raw, /\/v1\/verify/);
  assert.match(raw, /as_of/);
});

test('Postman environment template has empty OILPRICEAPI_KEY placeholder and zero real secrets', () => {
  assert.equal(environment._postman_variable_scope, 'environment');
  assert.ok(Array.isArray(environment.values));

  const apiKeyVar = environment.values.find((v) => v.key === 'OILPRICEAPI_KEY');
  assert.ok(apiKeyVar, 'Missing OILPRICEAPI_KEY variable in environment template');
  assert.equal(apiKeyVar.value, '', 'OILPRICEAPI_KEY must be an empty placeholder');
  assert.equal(apiKeyVar.type, 'secret');

  const baseUrlVar = environment.values.find((v) => v.key === 'base_url');
  assert.equal(baseUrlVar?.value, 'https://api.oilpriceapi.com');
});

test('OpenAPI 3.1 quickstart spec is valid and covers every Postman Collection endpoint', () => {
  assert.equal(openapi.openapi, '3.1.0');
  assert.equal(openapi.servers[0].url, 'https://api.oilpriceapi.com');
  assert.ok(openapi.components.securitySchemes.ApiKeyAuth);

  const requests = flattenRequests(collection.item);
  for (const { item } of requests) {
    const openApiPath = normalizePathForOpenApi(item.request.url.path);
    const method = item.request.method.toLowerCase();
    assert.ok(
      openapi.paths[openApiPath]?.[method],
      `OpenAPI 3.1 spec is missing ${method.toUpperCase()} ${openApiPath}`,
    );
  }
});

test('Repository contains no leaked API keys or live secrets', () => {
  const filesToScan = [];
  function walk(dir) {
    for (const entry of readdirSync(dir)) {
      if (entry === '.git' || entry === 'node_modules') continue;
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) {
        walk(full);
      } else {
        filesToScan.push(full);
      }
    }
  }
  walk(rootDir);

  for (const file of filesToScan) {
    const content = readFileSync(file, 'utf8');
    assert.doesNotMatch(
      content,
      /Token\s+[a-f0-9]{32,}/i,
      `Potential hardcoded OilPriceAPI token found in ${file}`,
    );
    assert.doesNotMatch(
      content,
      /sk_live_[A-Za-z0-9]+/,
      `Potential Stripe live secret found in ${file}`,
    );
  }
});
