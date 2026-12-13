// Firma un presigned POST de S3 (SigV4) sin dependencias externas.
// El cliente sólo puede elegir "svg": la clave, el tipo y el tamaño máximo
// los fija el servidor, y la política expira en 60 s.
import { createHmac } from "node:crypto";

const BUCKET = process.env.BUCKET;
const REGION = process.env.AWS_REGION;
const ORIGINS = JSON.parse(process.env.ALLOWED_ORIGINS);
const TYPES = {
  svg: { contentType: "image/svg+xml", max: Number(process.env.MAX_SVG_BYTES) },
};

const MX_TIME = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Mexico_City",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

const hmac = (key, data) => createHmac("sha256", key).update(data).digest();

const reply = (statusCode, body, origin) => ({
  statusCode,
  headers: {
    "content-type": "application/json",
    "cache-control": "no-store",
    ...(origin && {
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "POST,OPTIONS",
      "access-control-allow-headers": "content-type",
      vary: "Origin",
    }),
  },
  body: JSON.stringify(body),
});

export const handler = async (event) => {
  const headers = Object.fromEntries(
    Object.entries(event.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]),
  );
  const origin = ORIGINS.includes(headers.origin) ? headers.origin : null;

  if (event.httpMethod === "OPTIONS") return reply(origin ? 204 : 403, {}, origin);
  if (!origin) return reply(403, { error: "forbidden" }, null);
  if (event.httpMethod !== "POST") return reply(405, { error: "method" }, origin);

  let ext;
  try {
    ext = JSON.parse(event.body ?? "{}").type;
  } catch {
    return reply(400, { error: "bad json" }, origin);
  }
  const spec = Object.hasOwn(TYPES, ext) ? TYPES[ext] : null;
  if (!spec) return reply(400, { error: "type" }, origin);

  const now = new Date();
  const iso = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); // 20261212T173000Z
  const day = iso.slice(0, 8);
  // canon-v3-AAAA-MM-DDTHH-MM-SS-mmm.svg, hora de Ciudad de México.
  const mx = MX_TIME.format(now).replace(" ", "T").replaceAll(":", "-");
  const ms = String(now.getUTCMilliseconds()).padStart(3, "0");
  const key = `capturas/canon-v3-${mx}-${ms}.${ext}`;
  const scope = `${day}/${REGION}/s3/aws4_request`;
  const credential = `${process.env.AWS_ACCESS_KEY_ID}/${scope}`;

  const fields = {
    key,
    "Content-Type": spec.contentType,
    // Un SVG puede contener scripts: al abrirlo se descarga, no se renderiza.
    "Content-Disposition": "attachment",
    "x-amz-server-side-encryption": "AES256",
    "x-amz-algorithm": "AWS4-HMAC-SHA256",
    "x-amz-credential": credential,
    "x-amz-date": iso,
    "x-amz-security-token": process.env.AWS_SESSION_TOKEN,
  };

  const policy = Buffer.from(
    JSON.stringify({
      expiration: new Date(now.getTime() + 60_000).toISOString(),
      conditions: [
        { bucket: BUCKET },
        ["content-length-range", 1, spec.max],
        ...Object.entries(fields).map(([k, v]) => ({ [k]: v })),
      ],
    }),
  ).toString("base64");

  const kDate = hmac(`AWS4${process.env.AWS_SECRET_ACCESS_KEY}`, day);
  const kSigning = hmac(hmac(hmac(kDate, REGION), "s3"), "aws4_request");
  const signature = createHmac("sha256", kSigning).update(policy).digest("hex");

  return reply(
    200,
    {
      url: `https://${BUCKET}.s3.${REGION}.amazonaws.com/`,
      fields: { ...fields, policy, "x-amz-signature": signature },
    },
    origin,
  );
};
