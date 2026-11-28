import { isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";

/**
 * The object storage of the account Worker: skill bundles and icons, avatars, host logos, and
 * hosted-site files. Workers KV holds the bytes. This module keeps the R2 call shape the
 * marketplace, avatar, and hosted-site code already uses, so no call site changes: `get`, `put`,
 * `delete`, `head`, and `list`, with conditional reads and HTTP metadata.
 *
 * Each value carries its metadata in the KV metadata field (at most 1024 bytes): the content
 * type and cache control, the SHA-256 etag, the upload time, and the size. The publish script
 * writes the same metadata shape through `wrangler kv key put --metadata`, so a value the script
 * published and a value the Worker wrote read the same way.
 *
 * A conditional read that finds the object unchanged returns a head-only object with no `body`
 * property, exactly as R2 did: the caller answers 304 from it. A failed precondition
 * (`If-Match`, `If-Unmodified-Since`) returns the full body instead of a 412, because no caller
 * handles a 412 and browsers send only `If-None-Match` and `If-Modified-Since` on these routes.
 * Ranges are not supported: no caller reads a range.
 */

interface ObjectStoreHttpMetadata {
  contentType?: string;
  contentEncoding?: string;
  contentDisposition?: string;
  contentLanguage?: string;
  cacheControl?: string;
  cacheExpiry?: Date;
}

/** The conditions of a conditional read, as R2 accepted them. */
interface ObjectStoreConditional {
  etagMatches?: string;
  etagDoesNotMatch?: string;
  uploadedBefore?: Date;
  uploadedAfter?: Date;
}

interface ObjectStoreGetOptions {
  onlyIf?: ObjectStoreConditional | Headers;
}

interface ObjectStorePutOptions {
  httpMetadata?: ObjectStoreHttpMetadata | Headers;
}

interface ObjectStoreListOptions {
  prefix?: string;
  cursor?: string;
  limit?: number;
}

/** A stored object without its bytes: the answer of `head`, and of a conditional `get` that found the object unchanged. */
export interface ObjectStoreObject {
  key: string;
  size: number;
  uploaded: Date;
  httpEtag: string;
  httpMetadata?: ObjectStoreHttpMetadata;
  writeHttpMetadata(headers: Headers): void;
}

/** A stored object with its bytes. */
export interface ObjectStoreObjectBody extends ObjectStoreObject {
  readonly body: ReadableStream<Uint8Array>;
  readonly bodyUsed: boolean;
  arrayBuffer(): Promise<ArrayBuffer>;
  bytes(): Promise<Uint8Array>;
  text(): Promise<string>;
  json<T>(): Promise<T>;
  blob(): Promise<Blob>;
}

interface ObjectStoreListResult {
  objects: ObjectStoreObject[];
  truncated: boolean;
  cursor?: string;
  delimitedPrefixes: string[];
}

export interface ObjectStore {
  head(key: string): Promise<ObjectStoreObject | null>;
  /** With a definite `onlyIf`, an unchanged object comes back without its bytes, for a 304. */
  get(
    key: string,
    options: ObjectStoreGetOptions & { onlyIf: ObjectStoreConditional | Headers },
  ): Promise<ObjectStoreObjectBody | ObjectStoreObject | null>;
  /** Without options the object always comes back with its bytes, as R2 did. */
  get(key: string, options?: ObjectStoreGetOptions): Promise<ObjectStoreObjectBody | null>;
  put(
    key: string,
    value: string | ArrayBuffer | ArrayBufferView | ReadableStream,
    options?: ObjectStorePutOptions,
  ): Promise<ObjectStoreObject>;
  delete(keys: string | string[]): Promise<void>;
  list(options?: ObjectStoreListOptions): Promise<ObjectStoreListResult>;
}

/** The metadata KV stores beside each value. `etag` is the bare SHA-256 hex; `httpEtag` quotes it. */
interface StoredMetadata {
  contentType?: string;
  contentEncoding?: string;
  contentDisposition?: string;
  contentLanguage?: string;
  cacheControl?: string;
  cacheExpiry?: number;
  etag: string;
  uploaded: number;
  size: number;
}

function decodeStoredMetadata(value: unknown): StoredMetadata | null {
  if (!isDynamicRecord(value)) return null;
  if (!isString(value.etag) || !isNumber(value.uploaded) || !isNumber(value.size)) return null;
  const metadata: StoredMetadata = { etag: value.etag, uploaded: value.uploaded, size: value.size };
  if (isString(value.contentType)) metadata.contentType = value.contentType;
  if (isString(value.contentEncoding)) metadata.contentEncoding = value.contentEncoding;
  if (isString(value.contentDisposition)) metadata.contentDisposition = value.contentDisposition;
  if (isString(value.contentLanguage)) metadata.contentLanguage = value.contentLanguage;
  if (isString(value.cacheControl)) metadata.cacheControl = value.cacheControl;
  if (isNumber(value.cacheExpiry)) metadata.cacheExpiry = value.cacheExpiry;
  return metadata;
}

function storedHttpMetadata(metadata: StoredMetadata): ObjectStoreHttpMetadata | undefined {
  const http: ObjectStoreHttpMetadata = {};
  if (metadata.contentType !== undefined) http.contentType = metadata.contentType;
  if (metadata.contentEncoding !== undefined) http.contentEncoding = metadata.contentEncoding;
  if (metadata.contentDisposition !== undefined) http.contentDisposition = metadata.contentDisposition;
  if (metadata.contentLanguage !== undefined) http.contentLanguage = metadata.contentLanguage;
  if (metadata.cacheControl !== undefined) http.cacheControl = metadata.cacheControl;
  if (metadata.cacheExpiry !== undefined) http.cacheExpiry = new Date(metadata.cacheExpiry);
  return Object.keys(http).length > 0 ? http : undefined;
}

function writeStoredHttpMetadata(headers: Headers, httpMetadata: ObjectStoreHttpMetadata | undefined): void {
  if (!httpMetadata) return;
  if (httpMetadata.contentType !== undefined) headers.set("Content-Type", httpMetadata.contentType);
  if (httpMetadata.contentEncoding !== undefined) headers.set("Content-Encoding", httpMetadata.contentEncoding);
  if (httpMetadata.contentDisposition !== undefined)
    headers.set("Content-Disposition", httpMetadata.contentDisposition);
  if (httpMetadata.contentLanguage !== undefined) headers.set("Content-Language", httpMetadata.contentLanguage);
  if (httpMetadata.cacheControl !== undefined) headers.set("Cache-Control", httpMetadata.cacheControl);
  if (httpMetadata.cacheExpiry !== undefined) headers.set("Expires", httpMetadata.cacheExpiry.toUTCString());
}

function headObject(key: string, metadata: StoredMetadata): ObjectStoreObject {
  const httpMetadata = storedHttpMetadata(metadata);
  return {
    key,
    size: metadata.size,
    uploaded: new Date(metadata.uploaded),
    httpEtag: `"${metadata.etag}"`,
    ...(httpMetadata ? { httpMetadata } : {}),
    writeHttpMetadata(headers: Headers): void {
      writeStoredHttpMetadata(headers, httpMetadata);
    },
  };
}

/** The head-only object for a key whose stored metadata is missing: size 0 forces the caller to rewrite it. */
function emptyHeadObject(key: string): ObjectStoreObject {
  return headObject(key, { etag: "", uploaded: 0, size: 0 });
}

async function sha256Hex(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function readStream(stream: ReadableStream): Promise<Uint8Array<ArrayBuffer>> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    chunks.push(chunk.value);
    size += chunk.value.byteLength;
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

async function toBytes(
  value: string | ArrayBuffer | ArrayBufferView | ReadableStream,
): Promise<Uint8Array<ArrayBuffer>> {
  if (typeof value === "string") return new TextEncoder().encode(value);
  if (value instanceof ReadableStream) return readStream(value);
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  const view = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  const copy = new Uint8Array(view.byteLength);
  copy.set(view);
  return copy;
}

function readPutHttpMetadata(input: ObjectStoreHttpMetadata | Headers | undefined): ObjectStoreHttpMetadata {
  if (!input) return {};
  if (input instanceof Headers) {
    const http: ObjectStoreHttpMetadata = {};
    const contentType = input.get("Content-Type");
    if (contentType) http.contentType = contentType;
    const contentEncoding = input.get("Content-Encoding");
    if (contentEncoding) http.contentEncoding = contentEncoding;
    const contentDisposition = input.get("Content-Disposition");
    if (contentDisposition) http.contentDisposition = contentDisposition;
    const contentLanguage = input.get("Content-Language");
    if (contentLanguage) http.contentLanguage = contentLanguage;
    const cacheControl = input.get("Cache-Control");
    if (cacheControl) http.cacheControl = cacheControl;
    const expires = input.get("Expires");
    if (expires) {
      const parsed = Date.parse(expires);
      if (!Number.isNaN(parsed)) http.cacheExpiry = new Date(parsed);
    }
    return http;
  }
  return input;
}

/** True when the conditions say the object has not changed: the caller answers 304. */
function isNotModified(onlyIf: ObjectStoreConditional | Headers, etag: string, uploaded: Date): boolean {
  if (onlyIf instanceof Headers) {
    const ifNoneMatch = onlyIf.get("If-None-Match");
    if (ifNoneMatch !== null) {
      const candidates = ifNoneMatch.split(",").map((candidate) => candidate.trim());
      if (candidates.includes("*")) return true;
      return candidates.some((candidate) => candidate.replace(/^W\//u, "").replaceAll('"', "") === etag);
    }
    const ifModifiedSince = onlyIf.get("If-Modified-Since");
    if (ifModifiedSince !== null) {
      const since = Date.parse(ifModifiedSince);
      if (!Number.isNaN(since)) return uploaded.getTime() <= since;
    }
    return false;
  }
  if (onlyIf.etagDoesNotMatch !== undefined) {
    const expected = onlyIf.etagDoesNotMatch.replace(/^W\//u, "").replaceAll('"', "");
    if (expected === "*" || expected === etag) return true;
  }
  if (onlyIf.uploadedBefore !== undefined) return uploaded.getTime() < onlyIf.uploadedBefore.getTime();
  return false;
}

class KvObjectBody implements ObjectStoreObjectBody {
  readonly key: string;
  readonly size: number;
  readonly uploaded: Date;
  readonly httpEtag: string;
  readonly httpMetadata?: ObjectStoreHttpMetadata;
  private readonly data: Uint8Array<ArrayBuffer>;
  private used = false;

  constructor(head: ObjectStoreObject, bytes: Uint8Array<ArrayBuffer>) {
    this.key = head.key;
    this.size = head.size;
    this.uploaded = head.uploaded;
    this.httpEtag = head.httpEtag;
    if (head.httpMetadata !== undefined) this.httpMetadata = head.httpMetadata;
    this.data = bytes;
  }

  get body(): ReadableStream<Uint8Array> {
    this.used = true;
    return new Response(this.data).body ?? new ReadableStream<Uint8Array>();
  }

  get bodyUsed(): boolean {
    return this.used;
  }

  writeHttpMetadata(headers: Headers): void {
    writeStoredHttpMetadata(headers, this.httpMetadata);
  }

  async arrayBuffer(): Promise<ArrayBuffer> {
    this.used = true;
    return this.data.buffer.slice(this.data.byteOffset, this.data.byteOffset + this.data.byteLength);
  }

  async bytes(): Promise<Uint8Array> {
    this.used = true;
    return this.data.slice();
  }

  async text(): Promise<string> {
    this.used = true;
    return new TextDecoder().decode(this.data);
  }

  async json<T>(): Promise<T> {
    return JSON.parse(await this.text());
  }

  async blob(): Promise<Blob> {
    this.used = true;
    const options: BlobPropertyBag = {};
    const contentType = this.httpMetadata?.contentType;
    if (contentType !== undefined) options.type = contentType;
    return new Blob([this.data], options);
  }
}

class KvObjectStore implements ObjectStore {
  private readonly namespace: KVNamespace;

  constructor(namespace: KVNamespace) {
    this.namespace = namespace;
  }

  async head(key: string): Promise<ObjectStoreObject | null> {
    const found = await this.namespace.getWithMetadata<StoredMetadata>(key, "stream");
    if (found.value === null) return null;
    const metadata = decodeStoredMetadata(found.metadata);
    return metadata ? headObject(key, metadata) : emptyHeadObject(key);
  }

  async get(
    key: string,
    options: ObjectStoreGetOptions & { onlyIf: ObjectStoreConditional | Headers },
  ): Promise<ObjectStoreObjectBody | ObjectStoreObject | null>;
  async get(key: string, options?: ObjectStoreGetOptions): Promise<ObjectStoreObjectBody | null>;
  async get(key: string, options?: ObjectStoreGetOptions): Promise<ObjectStoreObjectBody | ObjectStoreObject | null> {
    const found = await this.namespace.getWithMetadata<StoredMetadata>(key, "stream");
    if (found.value === null) return null;
    const stored = decodeStoredMetadata(found.metadata);
    const etag = stored?.etag ?? "";
    const uploaded = stored ? new Date(stored.uploaded) : new Date(0);
    if (options?.onlyIf && isNotModified(options.onlyIf, etag, uploaded)) {
      return stored ? headObject(key, stored) : emptyHeadObject(key);
    }
    const bytes = await readStream(found.value);
    if (stored) return new KvObjectBody(headObject(key, stored), bytes);
    const metadata: StoredMetadata = { etag: await sha256Hex(bytes), uploaded: 0, size: bytes.byteLength };
    return new KvObjectBody(headObject(key, metadata), bytes);
  }

  async put(
    key: string,
    value: string | ArrayBuffer | ArrayBufferView | ReadableStream,
    options?: ObjectStorePutOptions,
  ): Promise<ObjectStoreObject> {
    const bytes = await toBytes(value);
    const http = readPutHttpMetadata(options?.httpMetadata);
    const metadata: StoredMetadata = {
      ...(http.contentType !== undefined ? { contentType: http.contentType } : {}),
      ...(http.contentEncoding !== undefined ? { contentEncoding: http.contentEncoding } : {}),
      ...(http.contentDisposition !== undefined ? { contentDisposition: http.contentDisposition } : {}),
      ...(http.contentLanguage !== undefined ? { contentLanguage: http.contentLanguage } : {}),
      ...(http.cacheControl !== undefined ? { cacheControl: http.cacheControl } : {}),
      ...(http.cacheExpiry !== undefined ? { cacheExpiry: http.cacheExpiry.getTime() } : {}),
      etag: await sha256Hex(bytes),
      uploaded: Date.now(),
      size: bytes.byteLength,
    };
    await this.namespace.put(key, bytes, { metadata });
    return headObject(key, metadata);
  }

  async delete(keys: string | string[]): Promise<void> {
    const list = Array.isArray(keys) ? keys : [keys];
    await Promise.all(list.map((key) => this.namespace.delete(key)));
  }

  async list(options?: ObjectStoreListOptions): Promise<ObjectStoreListResult> {
    const page = await this.namespace.list<StoredMetadata>({
      ...(options?.prefix !== undefined ? { prefix: options.prefix } : {}),
      ...(options?.cursor !== undefined ? { cursor: options.cursor } : {}),
      limit: options?.limit ?? 1000,
    });
    const objects = page.keys.map((entry) => {
      const metadata = decodeStoredMetadata(entry.metadata);
      return metadata ? headObject(entry.name, metadata) : emptyHeadObject(entry.name);
    });
    return {
      objects,
      truncated: !page.list_complete,
      ...(!page.list_complete ? { cursor: page.cursor } : {}),
      delimitedPrefixes: [],
    };
  }
}

/** The object store over one KV namespace. */
export function kvObjectStore(namespace: KVNamespace): ObjectStore {
  return new KvObjectStore(namespace);
}
