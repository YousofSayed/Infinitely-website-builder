// Declarative extension contract. Extensions are local source files discovered
// at server start; MCP tool arguments can only scaffold them, never inject code.
import { z } from "zod";

export const EXTENSION_NAME = /^[a-z][a-z0-9_]{2,40}$/;
export const EXTENSION_RISKS = Object.freeze(["read", "write", "live"]);
export const MAX_EXTENSIONS = 40;
export const MAX_EXTENSION_BYTES = 256 * 1024;

const SECRET_INPUT =
  /(?:^|_)(?:token|secret|password|passwd|authorization|api[_-]?key|nonce|cookie|credential|live_value)(?:_|$)/i;
const TYPES = new Set(["string", "number", "integer", "boolean", "array", "object"]);

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function validateJsonSchema(schema, errors = [], path = "inputSchema", depth = 0) {
  if (!isPlainObject(schema)) {
    errors.push(`${path} must be an object.`);
    return errors;
  }
  if (depth > 4) {
    errors.push(`${path} is nested too deeply.`);
    return errors;
  }
  if (!TYPES.has(String(schema.type))) {
    errors.push(`${path}.type must be one of ${[...TYPES].join(", ")}.`);
    return errors;
  }
  if (schema.enum !== undefined) {
    if (!Array.isArray(schema.enum) || !schema.enum.length || schema.enum.length > 30) {
      errors.push(`${path}.enum must be a non-empty list of at most 30 primitive values.`);
    } else if (schema.enum.some((value) => value !== null && ["object", "function"].includes(typeof value))) {
      errors.push(`${path}.enum may only contain primitive values.`);
    }
  }
  if (schema.type === "object") {
    const props = schema.properties;
    if (props === undefined) return errors;
    if (!isPlainObject(props) || (depth === 0 && Object.keys(props).length === 0)) {
      errors.push(`${path}.properties must be a non-empty object of typed properties.`);
      return errors;
    }
    if (Object.keys(props).length > 20) errors.push(`${path} has more than 20 properties.`);
    for (const [key, child] of Object.entries(props)) {
      if (SECRET_INPUT.test(key)) errors.push(`${path}.${key} looks like a secret argument and is not allowed.`);
      validateJsonSchema(child, errors, `${path}.${key}`, depth + 1);
    }
    if (schema.required !== undefined) {
      if (!Array.isArray(schema.required) || schema.required.some((key) => !Object.hasOwn(props, key))) {
        errors.push(`${path}.required must list only declared properties.`);
      }
    }
  }
  if (schema.type === "array") {
    if (!schema.items) errors.push(`${path}.items is required.`);
    else validateJsonSchema(schema.items, errors, `${path}[]`, depth + 1);
    if (schema.minItems !== undefined || schema.maxItems !== undefined) {
      const min = Number(schema.minItems ?? 0);
      const max = Number(schema.maxItems ?? Number.MAX_SAFE_INTEGER);
      if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < min) {
        errors.push(`${path} has invalid array bounds.`);
      }
    }
  }
  if (schema.type === "string") {
    for (const key of ["minLength", "maxLength"]) {
      if (schema[key] !== undefined && (!Number.isInteger(schema[key]) || schema[key] < 0)) {
        errors.push(`${path}.${key} must be a non-negative integer.`);
      }
    }
  }
  if (schema.type === "number" || schema.type === "integer") {
    for (const key of ["minimum", "maximum"]) {
      if (schema[key] !== undefined && !Number.isFinite(Number(schema[key]))) {
        errors.push(`${path}.${key} must be a finite number.`);
      }
    }
  }
  return errors;
}

function wrap(schema, required) {
  return required ? schema : schema.optional();
}

function asEnum(schema, base) {
  return Array.isArray(schema.enum) ? base.refine((value) => schema.enum.includes(value)) : base;
}

export function jsonSchemaToZod(schema, required = false) {
  let base;
  switch (schema.type) {
    case "string": {
      let value = z.string();
      if (Number.isInteger(schema.minLength)) value = value.min(schema.minLength);
      if (Number.isInteger(schema.maxLength)) value = value.max(schema.maxLength);
      base = asEnum(schema, value);
      break;
    }
    case "number":
    case "integer": {
      let value = z.number();
      if (schema.type === "integer") value = value.int();
      if (Number.isFinite(Number(schema.minimum))) value = value.min(Number(schema.minimum));
      if (Number.isFinite(Number(schema.maximum))) value = value.max(Number(schema.maximum));
      base = asEnum(schema, value);
      break;
    }
    case "boolean":
      base = asEnum(schema, z.boolean());
      break;
    case "array": {
      let value = z.array(jsonSchemaToZod(schema.items, true));
      if (Number.isInteger(schema.minItems)) value = value.min(schema.minItems);
      if (Number.isInteger(schema.maxItems)) value = value.max(schema.maxItems);
      base = value;
      break;
    }
    case "object": {
      const props = schema.properties || {};
      const requiredKeys = new Set(Array.isArray(schema.required) ? schema.required : []);
      const shape = {};
      for (const [key, child] of Object.entries(props)) {
        shape[key] = jsonSchemaToZod(child, requiredKeys.has(key));
      }
      base = z.object(shape).strict();
      break;
    }
    default:
      throw new Error(`Unsupported extension schema type: ${schema.type}`);
  }
  return wrap(base, required);
}

/** Validate a local extension module's declarative spec. Never executes its run(). */
export function validateExtensionSpec(spec, { reserved = new Set(), sourceName = "" } = {}) {
  const errors = [];
  if (!isPlainObject(spec)) throw new Error("Extension must export a spec object.");
  const name = String(spec.name || "");
  if (!EXTENSION_NAME.test(name)) {
    errors.push("name must be lowercase letters, digits and underscores (3-41 characters).");
  }
  if (sourceName && sourceName !== name) {
    errors.push(`name "${name}" must match the file name "${sourceName}.mjs".`);
  }
  if (reserved.has(name)) errors.push(`"${name}" is already a registered tool name.`);
  const description = String(spec.description || "").replace(/\s+/g, " ").trim();
  if (description.length < 10 || description.length > 600) {
    errors.push("description must be 10-600 characters.");
  }
  if (!EXTENSION_RISKS.includes(String(spec.risk))) {
    errors.push('risk must be "read", "write", or "live".');
  }
  if (typeof spec.run !== "function") errors.push("run(args, ctx) must be an async function.");
  const gates = isPlainObject(spec.gates) ? spec.gates : {};
  if (spec.risk !== "read" && gates.confirm !== true) {
    errors.push("write and live extensions must declare gates.confirm:true.");
  }
  if (spec.risk === "live" && gates.liveApproval !== true) {
    errors.push('live extensions must declare gates.liveApproval:true and require liveApproval:"PUBLISH NOW".');
  }
  if (gates.dryRun !== undefined && typeof gates.dryRun !== "boolean") {
    errors.push("gates.dryRun must be a boolean.");
  }
  const inputSchema = spec.inputSchema || { type: "object", properties: {} };
  validateJsonSchema(inputSchema, errors);
  if (errors.length) throw new Error(`Invalid extension "${name || sourceName || "(unnamed)"}": ${errors.join(" ")}`);
  return {
    name,
    description,
    risk: String(spec.risk),
    gates: { dryRun: gates.dryRun === true, confirm: gates.confirm === true, liveApproval: gates.liveApproval === true },
    inputSchema,
    run: spec.run,
  };
}
