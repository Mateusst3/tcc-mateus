import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const root = new URL('../', import.meta.url);
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);

// Exercise the installed SDK encoder, not an imitation of its accepted parts.
function loadTs(relativePath, imports = {}) {
  const source = readFileSync(new URL(relativePath, root), 'utf8');
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', output)(
    (name) => { if (name in imports) return imports[name]; throw new Error(`Unexpected import: ${name}`); },
    module, module.exports,
  );
  return module.exports;
}

const blobUtils = loadTs('node_modules/expo/src/utils/blobUtils.ts');
const { convertFormDataAsync } = loadTs('node_modules/expo/src/winter/fetch/convertFormData.ts', {
  '../../utils/blobUtils': blobUtils,
});
const { installFormDataPatch } = loadTs('node_modules/expo/src/winter/FormData.ts');
class RNFormData { constructor() { this._parts = []; } }
const NativeFormData = installFormDataPatch(RNFormData);
class DeviceFile {
  constructor(uri) { this.uri = uri; this.name = 'photo.jpg'; this.type = 'image/jpeg'; }
  async bytes() { return jpeg; }
}

function client(platform) {
  return loadTs('src/features/poker/api.ts', {
    'expo-file-system': { File: DeviceFile },
    'react-native': { Platform: { OS: platform } },
  });
}

function restoreGlobals(t) {
  const previousForm = globalThis.FormData;
  const previousFetch = globalThis.fetch;
  const previousUrl = process.env.EXPO_PUBLIC_VISION_API_URL;
  t.after(() => {
    globalThis.FormData = previousForm;
    globalThis.fetch = previousFetch;
    if (previousUrl === undefined) delete process.env.EXPO_PUBLIC_VISION_API_URL;
    else process.env.EXPO_PUBLIC_VISION_API_URL = previousUrl;
  });
  process.env.EXPO_PUBLIC_VISION_API_URL = 'http://vision.test';
}

function assertJpegPart(body) {
  const raw = Buffer.from(body);
  assert.ok(raw.includes(Buffer.from(jpeg)), 'multipart must contain actual JPEG bytes');
  const headers = raw.toString('latin1');
  assert.match(headers, /name="image"; filename="[^"]+\.jpg"/);
  assert.match(headers, /content-type: image\/jpeg/i);
  assert.doesNotMatch(headers, /\[object Object\]/);
}

test('reproduces SDK 57 rejection of the previous URI-object upload', async () => {
  const form = new NativeFormData();
  form.append('image', { uri: 'file:///photo.jpg', name: 'mesa.jpg', type: 'image/jpeg' });
  await assert.rejects(convertFormDataAsync(form), /Unsupported FormDataPart implementation/);
});

for (const platform of ['ios', 'android']) {
  test(`${platform}: photo upload passes the real Expo multipart encoder`, async (t) => {
    restoreGlobals(t);
    globalThis.FormData = NativeFormData;
    const signal = new AbortController().signal;
    globalThis.fetch = async (url, options) => {
      assert.equal(url, 'http://vision.test/v1/card-detections');
      assert.equal(options.signal, signal);
      assert.equal(options.headers['Content-Type'], undefined, 'fetch must generate the boundary');
      assert.ok(options.body.get('image') instanceof DeviceFile);
      const { body } = await convertFormDataAsync(options.body);
      assertJpegPart(body);
      return Response.json({ detections: [], model_version: 'deepseek-flash' });
    };
    const result = await client(platform).detectCards('file:///photo.jpg', signal);
    assert.equal(result.model_version, 'deepseek-flash');
  });
}

test('web: uploads the downloaded Blob with a JPEG filename', async (t) => {
  restoreGlobals(t);
  let requests = 0;
  globalThis.fetch = async (url, options) => {
    requests++;
    if (url === 'blob:photo') return new Response(jpeg, { headers: { 'Content-Type': 'image/jpeg' } });
    assert.equal(url, 'http://vision.test/v1/card-detections');
    assert.ok(options.body.get('image') instanceof Blob);
    const { body } = await convertFormDataAsync(options.body);
    assertJpegPart(body);
    return Response.json({ detections: [] });
  };
  await client('web').detectCards('blob:photo');
  assert.equal(requests, 2);
});
