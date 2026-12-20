import {
  ENTROPY_BYTES,
  SelectionError,
  type EntropyBlock,
  type EntropyProvider,
} from "./selection";

const CLOUD_BLOCK_BYTES = 1024;
const DEFAULT_CLOUD_ENDPOINT = "https://api-eus.qrypt.com/api/v1/quantum-entropy";

export type QryptInterface = "cloud" | "appliance";

export class QryptError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 502) {
    super(message);
    this.name = "QryptError";
    this.statusCode = statusCode;
  }
}

export interface QryptEnvironment {
  [key: string]: string | undefined;
  QRYPT_EAAS_TOKEN?: string;
  QRYPT_INTERFACE?: string;
  QRYPT_CLOUD_URL?: string;
  QRYPT_APPLIANCE_URL?: string;
  QRYPT_TIMEOUT_MS?: string;
}

export interface PublicQryptConfig {
  interface: QryptInterface;
  interfaceLabel: string;
  credentialConfigured: boolean;
  applianceUrlConfigured: boolean;
}

function interfaceLabel(value: QryptInterface): string {
  return value === "cloud" ? "Hosted cloud EaaS REST API" : "Quantum Entropy Appliance API";
}

function configuredInterface(env: QryptEnvironment): QryptInterface {
  const value = (env.QRYPT_INTERFACE ?? "cloud").trim().toLowerCase();
  if (value !== "cloud" && value !== "appliance") {
    throw new QryptError("QRYPT_INTERFACE must be either 'cloud' or 'appliance'.", 503);
  }
  return value;
}

function timeoutFrom(env: QryptEnvironment): number {
  const raw = env.QRYPT_TIMEOUT_MS ?? "12000";
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1000 || value > 30000) {
    throw new QryptError("QRYPT_TIMEOUT_MS must be an integer from 1000 to 30000.", 503);
  }
  return value;
}

export function getPublicQryptConfig(env: QryptEnvironment = process.env): PublicQryptConfig {
  const value = configuredInterface(env);
  return {
    interface: value,
    interfaceLabel: interfaceLabel(value),
    credentialConfigured: value === "appliance" || Boolean(env.QRYPT_EAAS_TOKEN?.trim()),
    applianceUrlConfigured: Boolean(env.QRYPT_APPLIANCE_URL?.trim()),
  };
}

export function decodeBase64Strict(value: string): Uint8Array {
  if (
    value.length === 0 ||
    value.length % 4 !== 0 ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)
  ) {
    throw new QryptError("Qrypt returned malformed Base64 entropy.");
  }
  const decoded = Buffer.from(value, "base64");
  if (decoded.toString("base64") !== value) {
    throw new QryptError("Qrypt returned non-canonical Base64 entropy.");
  }
  return new Uint8Array(decoded);
}

function validateEndpoint(raw: string, kind: QryptInterface): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new QryptError("The configured Qrypt endpoint is not a valid URL.", 503);
  }
  const localAppliance = kind === "appliance" && url.protocol === "http:";
  if (url.protocol !== "https:" && !localAppliance) {
    throw new QryptError("Qrypt cloud requests require HTTPS. Appliance HTTP is permitted only for on-premises deployments.", 503);
  }
  if (url.username || url.password || url.hash) {
    throw new QryptError("The Qrypt endpoint must not contain embedded credentials or a fragment.", 503);
  }
  return url;
}

async function parseJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new QryptError("Qrypt returned a response that was not valid JSON.");
  }
}

function throwForStatus(response: Response, kind: QryptInterface): void {
  if (response.ok) return;
  const service = kind === "cloud" ? "Qrypt cloud EaaS" : "The Qrypt appliance";
  const messages: Record<number, string> = {
    400: `${service} rejected the request format (400). Check the configured interface and endpoint.`,
    401: `${service} rejected the credentials (401). Check the configured access token.`,
    403: `${service} reported that the account entropy allotment has been reached (403).`,
    429: `${service} rate limit was reached (429). Wait a moment before retrying.`,
    500: `${service} encountered an internal error (500). No local fallback was used.`,
    503: `${service} entropy supply is temporarily unavailable (503). Please retry shortly.`,
  };
  throw new QryptError(
    messages[response.status] ?? `${service} returned HTTP ${response.status}. No local fallback was used.`,
    response.status === 401 ? 401 : response.status === 403 ? 403 : 502,
  );
}

class CloudQryptProvider implements EntropyProvider {
  readonly providerName = "Qrypt Entropy-as-a-Service";
  readonly interfaceName = interfaceLabel("cloud");
  readonly sourceClassification = "qrypt" as const;

  constructor(
    private readonly endpoint: URL,
    private readonly token: string,
    private readonly timeoutMs: number,
    private readonly fetchImpl: typeof fetch,
  ) {}

  async fetchBlock(): Promise<EntropyBlock> {
    const url = new URL(this.endpoint);
    url.searchParams.set("size", "1");
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${this.token}`,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      throw new QryptError("The Qrypt cloud request failed or timed out. Check your network and try again. No local fallback was used.");
    }
    throwForStatus(response, "cloud");
    const body = await parseJson(response);
    if (typeof body !== "object" || body === null) {
      throw new QryptError("Qrypt cloud returned an invalid response schema.");
    }
    const record = body as Record<string, unknown>;
    if (record.size !== 1 || !Array.isArray(record.random) || record.random.length !== 1 || typeof record.random[0] !== "string") {
      throw new QryptError("Qrypt cloud must return size: 1 and exactly one Base64 string in random.");
    }
    const bytes = decodeBase64Strict(record.random[0]);
    if (bytes.length !== CLOUD_BLOCK_BYTES) {
      throw new QryptError(`Qrypt cloud returned ${bytes.length} bytes; exactly ${CLOUD_BLOCK_BYTES} were expected.`);
    }
    return { bytes };
  }
}

class ApplianceQryptProvider implements EntropyProvider {
  readonly providerName = "Qrypt Quantum Entropy Appliance";
  readonly interfaceName = interfaceLabel("appliance");
  readonly sourceClassification = "qrypt" as const;

  constructor(
    private readonly endpoint: URL,
    private readonly timeoutMs: number,
    private readonly fetchImpl: typeof fetch,
  ) {}

  async fetchBlock(): Promise<EntropyBlock> {
    let response: Response;
    try {
      response = await this.fetchImpl(this.endpoint, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ block_size: ENTROPY_BYTES, block_count: 1 }),
        cache: "no-store",
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      throw new QryptError("The Qrypt appliance request failed or timed out. Check the appliance connection and try again. No local fallback was used.");
    }
    throwForStatus(response, "appliance");
    const body = await parseJson(response);
    if (typeof body !== "object" || body === null) {
      throw new QryptError("The Qrypt appliance returned an invalid response schema.");
    }
    const record = body as Record<string, unknown>;
    if (!Array.isArray(record.entropy) || record.entropy.length !== 1 || typeof record.entropy[0] !== "string") {
      throw new QryptError("The Qrypt appliance must return exactly one Base64 string in entropy.");
    }
    if (record.extensions !== undefined && !Array.isArray(record.extensions)) {
      throw new QryptError("The Qrypt appliance returned an invalid extensions field.");
    }
    const bytes = decodeBase64Strict(record.entropy[0]);
    if (bytes.length !== ENTROPY_BYTES) {
      throw new QryptError(`The Qrypt appliance returned ${bytes.length} bytes; exactly ${ENTROPY_BYTES} were expected.`);
    }
    return { bytes };
  }
}

export function createQryptProvider(
  env: QryptEnvironment = process.env,
  fetchImpl: typeof fetch = fetch,
): EntropyProvider {
  const kind = configuredInterface(env);
  const timeoutMs = timeoutFrom(env);
  if (kind === "cloud") {
    const token = env.QRYPT_EAAS_TOKEN?.trim();
    if (!token) {
      throw new QryptError("Qrypt is not configured. Add QRYPT_EAAS_TOKEN to your local .env file, then restart the application.", 503);
    }
    const endpoint = validateEndpoint(env.QRYPT_CLOUD_URL?.trim() || DEFAULT_CLOUD_ENDPOINT, kind);
    return new CloudQryptProvider(endpoint, token, timeoutMs, fetchImpl);
  }

  const applianceUrl = env.QRYPT_APPLIANCE_URL?.trim();
  if (!applianceUrl) {
    throw new QryptError("QRYPT_APPLIANCE_URL is required when QRYPT_INTERFACE=appliance.", 503);
  }
  // The published appliance OpenAPI schema defines no authentication header.
  // Deployment network controls and optional TLS are therefore left to the appliance.
  const endpoint = validateEndpoint(applianceUrl, kind);
  return new ApplianceQryptProvider(endpoint, timeoutMs, fetchImpl);
}

export function asPublicError(error: unknown): { message: string; statusCode: number } {
  if (error instanceof QryptError) {
    return { message: error.message, statusCode: error.statusCode };
  }
  if (error instanceof SelectionError) {
    return { message: error.message, statusCode: 422 };
  }
  return {
    message: "The selection could not be completed. No local random fallback was used; please try again.",
    statusCode: 500,
  };
}
