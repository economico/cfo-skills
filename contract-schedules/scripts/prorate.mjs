#!/usr/bin/env node
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MINOR_RE = /^(0|-?[1-9]\d*)$/;
const MS_PER_DAY = 86_400_000;
const VALID_METHODS = new Set(["daily", "monthly"]);
const VALID_REMAINDERS = new Set(["largest-remainder", "last", "first"]);

function pad2(n) {
  return String(n).padStart(2, "0");
}

function pad4(n) {
  return String(n).padStart(4, "0");
}

export function parseIsoDate(value, label = "date") {
  if (typeof value !== "string") {
    throw new Error(`${label} must be a YYYY-MM-DD string`);
  }
  const match = DATE_RE.exec(value);
  if (!match) {
    throw new Error(`${label} "${value}" must match YYYY-MM-DD`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcMs = Date.UTC(year, month - 1, day);
  const check = new Date(utcMs);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    throw new Error(`${label} "${value}" is not a valid calendar date`);
  }
  return {
    year,
    month,
    day,
    dayIndex: utcMs / MS_PER_DAY,
    iso: value,
  };
}

export function formatDayIndex(dayIndex) {
  const date = new Date(dayIndex * MS_PER_DAY);
  return `${pad4(date.getUTCFullYear())}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

export function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function daysInclusive(startIso, endIso) {
  const start = parseIsoDate(startIso, "start");
  const end = parseIsoDate(endIso, "end");
  if (end.dayIndex < start.dayIndex) {
    throw new Error(`end (${endIso}) cannot precede start (${startIso})`);
  }
  return end.dayIndex - start.dayIndex + 1;
}

export function addDays(iso, delta) {
  const parsed = parseIsoDate(iso, "date");
  return formatDayIndex(parsed.dayIndex + delta);
}

export function parseMinor(value, label = "amount") {
  if (typeof value === "bigint") return value;
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) {
      throw new Error(`${label} must be a safe integer, bigint, or canonical integer string`);
    }
    return BigInt(value);
  }
  if (typeof value === "string" && MINOR_RE.test(value)) {
    return BigInt(value);
  }
  throw new Error(`${label} "${String(value)}" must be a canonical minor-unit integer`);
}

function validateMethod(method) {
  if (!VALID_METHODS.has(method)) {
    throw new Error(`method "${String(method)}" must be "daily" or "monthly"`);
  }
}

function validateRemainder(remainder) {
  if (!VALID_REMAINDERS.has(remainder)) {
    throw new Error(
      `remainder "${String(remainder)}" must be "largest-remainder", "last", or "first"`,
    );
  }
}

function gcd(a, b) {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

function lcm(a, b) {
  if (a === 0n || b === 0n) return 0n;
  return (a / gcd(a, b)) * b;
}

function monthBuckets(startIso, endIso) {
  const start = parseIsoDate(startIso, "start");
  const end = parseIsoDate(endIso, "end");
  if (end.dayIndex < start.dayIndex) {
    throw new Error(`end (${endIso}) cannot precede start (${startIso})`);
  }
  const buckets = [];
  let year = start.year;
  let month = start.month;
  while (year < end.year || (year === end.year && month <= end.month)) {
    const mDays = daysInMonth(year, month);
    const firstDay = year === start.year && month === start.month ? start.day : 1;
    const lastDay = year === end.year && month === end.month ? end.day : mDays;
    const days = lastDay - firstDay + 1;
    buckets.push({
      month: `${pad4(year)}-${pad2(month)}`,
      start: `${pad4(year)}-${pad2(month)}-${pad2(firstDay)}`,
      end: `${pad4(year)}-${pad2(month)}-${pad2(lastDay)}`,
      postingDate: `${pad4(year)}-${pad2(month)}-${pad2(lastDay)}`,
      days,
      monthDays: mDays,
      fullMonth: days === mDays,
    });
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return buckets;
}

function bucketWeights(buckets, method) {
  if (method === "daily") {
    return buckets.map((b) => BigInt(b.days));
  }
  let common = 1n;
  for (const b of buckets) {
    common = lcm(common, BigInt(b.monthDays));
  }
  return buckets.map((b) => BigInt(b.days) * (common / BigInt(b.monthDays)));
}

export function allocateByWeights(totalMinor, weights, remainder = "largest-remainder") {
  const total = parseMinor(totalMinor, "totalMinor");
  validateRemainder(remainder);
  if (!Array.isArray(weights) || weights.length === 0) {
    throw new Error("weights must be a non-empty array");
  }
  const bigWeights = weights.map((w, i) => {
    const val = typeof w === "bigint" ? w : BigInt(w);
    if (val < 0n) throw new Error(`weight[${i}] must be non-negative`);
    return val;
  });
  const totalWeight = bigWeights.reduce((acc, w) => acc + w, 0n);
  if (totalWeight <= 0n) {
    throw new Error("sum of weights must be positive");
  }
  const sign = total < 0n ? -1n : 1n;
  const absTotal = total < 0n ? -total : total;

  const quotients = new Array(bigWeights.length);
  const mods = new Array(bigWeights.length);
  let allocated = 0n;
  for (let i = 0; i < bigWeights.length; i += 1) {
    const numerator = absTotal * bigWeights[i];
    const q = numerator / totalWeight;
    quotients[i] = q;
    mods[i] = numerator % totalWeight;
    allocated += q;
  }

  const leftover = absTotal - allocated;
  if (leftover > 0n) {
    if (remainder === "last") {
      let target = bigWeights.length - 1;
      while (target > 0 && bigWeights[target] === 0n) target -= 1;
      quotients[target] += leftover;
    } else if (remainder === "first") {
      let target = 0;
      while (target < bigWeights.length - 1 && bigWeights[target] === 0n) target += 1;
      quotients[target] += leftover;
    } else {
      const indices = bigWeights
        .map((w, index) => ({ index, w, mod: mods[index] }))
        .filter((entry) => entry.w > 0n)
        .sort((a, b) => {
          if (a.mod !== b.mod) return a.mod > b.mod ? -1 : 1;
          return b.index - a.index;
        });
      const count = Number(leftover);
      for (let k = 0; k < count; k += 1) {
        quotients[indices[k % indices.length].index] += 1n;
      }
    }
  }

  return quotients.map((q) => (q === 0n ? 0n : sign * q));
}

export function buildSchedule({
  start,
  end,
  totalMinor,
  method = "daily",
  remainder = "largest-remainder",
}) {
  validateMethod(method);
  validateRemainder(remainder);
  const total = parseMinor(totalMinor, "totalMinor");
  const buckets = monthBuckets(start, end);
  const weights = bucketWeights(buckets, method);
  const amounts = allocateByWeights(total, weights, remainder);
  const totalDays = buckets.reduce((acc, b) => acc + b.days, 0);

  let cumulative = 0n;
  const periods = buckets.map((bucket, index) => {
    const amountMinor = amounts[index];
    cumulative += amountMinor;
    return {
      ...bucket,
      amountMinor,
      cumulativeRecognizedMinor: cumulative,
      remainingDeferredMinor: total - cumulative,
    };
  });

  return {
    mode: "schedule",
    method,
    remainder,
    start,
    end,
    totalDays,
    totalMinor: total,
    periods,
  };
}

function splitWeightsAtDate(startIso, endIso, splitDateIso, method) {
  const start = parseIsoDate(startIso, "start");
  const end = parseIsoDate(endIso, "end");
  const split = parseIsoDate(splitDateIso, "splitDate");
  if (split.dayIndex < start.dayIndex || split.dayIndex > end.dayIndex + 1) {
    throw new Error(
      `split date (${splitDateIso}) must lie within [${startIso}, ${formatDayIndex(end.dayIndex + 1)}]`,
    );
  }
  const beforeEndIso = split.dayIndex > start.dayIndex ? formatDayIndex(split.dayIndex - 1) : null;
  const afterStartIso = split.dayIndex <= end.dayIndex ? splitDateIso : null;

  const beforeBuckets = beforeEndIso ? monthBuckets(startIso, beforeEndIso) : [];
  const afterBuckets = afterStartIso ? monthBuckets(afterStartIso, endIso) : [];

  const beforeDays = beforeBuckets.reduce((acc, b) => acc + b.days, 0);
  const afterDays = afterBuckets.reduce((acc, b) => acc + b.days, 0);

  if (method === "daily") {
    return {
      beforeDays,
      afterDays,
      beforeEndIso,
      afterStartIso,
      beforeWeight: BigInt(beforeDays),
      afterWeight: BigInt(afterDays),
    };
  }

  let common = 1n;
  for (const b of beforeBuckets) common = lcm(common, BigInt(b.monthDays));
  for (const b of afterBuckets) common = lcm(common, BigInt(b.monthDays));

  const beforeWeight = beforeBuckets.reduce(
    (acc, b) => acc + BigInt(b.days) * (common / BigInt(b.monthDays)),
    0n,
  );
  const afterWeight = afterBuckets.reduce(
    (acc, b) => acc + BigInt(b.days) * (common / BigInt(b.monthDays)),
    0n,
  );

  return {
    beforeDays,
    afterDays,
    beforeEndIso,
    afterStartIso,
    beforeWeight,
    afterWeight,
  };
}

export function amendSchedule({
  start,
  end,
  effectiveDate,
  oldTotalMinor,
  newTotalMinor,
  deltaMinor,
  alreadyRecognizedMinor,
  method = "daily",
  remainder = "largest-remainder",
}) {
  validateMethod(method);
  validateRemainder(remainder);
  const parsedStart = parseIsoDate(start, "start");
  const parsedEnd = parseIsoDate(end, "end");
  const parsedEff = parseIsoDate(effectiveDate, "effectiveDate");
  if (parsedEnd.dayIndex < parsedStart.dayIndex) {
    throw new Error(`end (${end}) cannot precede start (${start})`);
  }
  if (parsedEff.dayIndex < parsedStart.dayIndex || parsedEff.dayIndex > parsedEnd.dayIndex) {
    throw new Error(`effectiveDate (${effectiveDate}) must lie within [${start}, ${end}]`);
  }

  const hasOld = oldTotalMinor !== undefined && oldTotalMinor !== null;
  const hasNew = newTotalMinor !== undefined && newTotalMinor !== null;
  const hasDelta = deltaMinor !== undefined && deltaMinor !== null;
  if (!hasDelta && !(hasOld && hasNew)) {
    throw new Error("amendSchedule requires deltaMinor, or both oldTotalMinor and newTotalMinor");
  }

  const split = splitWeightsAtDate(start, end, effectiveDate, method);
  const oldTotal = hasOld ? parseMinor(oldTotalMinor, "oldTotalMinor") : null;
  const newTotal = hasNew ? parseMinor(newTotalMinor, "newTotalMinor") : null;

  let resolvedDelta;
  if (hasDelta) {
    resolvedDelta = parseMinor(deltaMinor, "deltaMinor");
  } else {
    const [, proratedDelta] = allocateByWeights(
      newTotal - oldTotal,
      [split.beforeWeight, split.afterWeight],
      remainder,
    );
    resolvedDelta = proratedDelta;
  }

  const deltaSchedule = buildSchedule({
    start: effectiveDate,
    end,
    totalMinor: resolvedDelta,
    method,
    remainder,
  });

  const result = {
    mode: "amend",
    method,
    remainder,
    start,
    end,
    effectiveDate,
    elapsedDaysBeforeAmendment: split.beforeDays,
    remainingDays: split.afterDays,
    deltaMinor: resolvedDelta,
    deltaPeriods: deltaSchedule.periods,
  };

  if (oldTotal !== null) {
    let recognizedBefore;
    if (alreadyRecognizedMinor !== undefined && alreadyRecognizedMinor !== null) {
      recognizedBefore = parseMinor(alreadyRecognizedMinor, "alreadyRecognizedMinor");
    } else if (split.beforeDays === 0) {
      recognizedBefore = 0n;
    } else {
      const [earnedOld] = allocateByWeights(
        oldTotal,
        [split.beforeWeight, split.afterWeight],
        remainder,
      );
      recognizedBefore = earnedOld;
    }
    const unamortizedOldMinor = oldTotal - recognizedBefore;
    const revisedRemainingMinor = unamortizedOldMinor + resolvedDelta;
    const revisedSchedule = buildSchedule({
      start: effectiveDate,
      end,
      totalMinor: revisedRemainingMinor,
      method,
      remainder,
    });
    result.oldTotalMinor = oldTotal;
    if (newTotal !== null) result.newAnnualizedTotalMinor = newTotal;
    result.alreadyRecognizedMinor = recognizedBefore;
    result.unamortizedOldMinor = unamortizedOldMinor;
    result.revisedContractTotalMinor = oldTotal + resolvedDelta;
    result.revisedRemainingMinor = revisedRemainingMinor;
    result.revisedPeriods = revisedSchedule.periods;
  }

  return result;
}

export function cancelSchedule({
  start,
  end,
  cancelDate,
  totalMinor,
  alreadyRecognizedMinor = 0n,
  method = "daily",
  remainder = "largest-remainder",
}) {
  validateMethod(method);
  validateRemainder(remainder);
  const total = parseMinor(totalMinor, "totalMinor");
  const alreadyRecognized = parseMinor(alreadyRecognizedMinor, "alreadyRecognizedMinor");
  const split = splitWeightsAtDate(start, end, cancelDate, method);

  let earnedMinor;
  let unearnedMinor;
  if (split.beforeDays === 0) {
    earnedMinor = 0n;
    unearnedMinor = total;
  } else if (split.afterDays === 0) {
    earnedMinor = total;
    unearnedMinor = 0n;
  } else {
    [earnedMinor, unearnedMinor] = allocateByWeights(
      total,
      [split.beforeWeight, split.afterWeight],
      remainder,
    );
  }

  const catchUpRecognitionMinor = earnedMinor - alreadyRecognized;
  const unamortizedBalanceBeforeCancelMinor = total - alreadyRecognized;
  const earnedPeriods =
    split.beforeEndIso !== null
      ? buildSchedule({
          start,
          end: split.beforeEndIso,
          totalMinor: earnedMinor,
          method,
          remainder,
        }).periods
      : [];

  return {
    mode: "cancel",
    method,
    remainder,
    start,
    end,
    cancelDate,
    lastServiceDate: split.beforeEndIso,
    totalDays: split.beforeDays + split.afterDays,
    earnedDays: split.beforeDays,
    unearnedDays: split.afterDays,
    totalMinor: total,
    earnedMinor,
    unearnedMinor,
    alreadyRecognizedMinor: alreadyRecognized,
    unamortizedBalanceBeforeCancelMinor,
    catchUpRecognitionMinor,
    reversalMinor: unearnedMinor,
    earnedPeriods,
  };
}

export function serializeResult(value) {
  return JSON.stringify(
    value,
    (_key, v) => (typeof v === "bigint" ? v.toString() : v),
    2,
  );
}

const HELP_TEXT = `Usage:
  prorate.mjs schedule --start YYYY-MM-DD --end YYYY-MM-DD --total <minor> [--method daily|monthly] [--remainder largest-remainder|last|first]
  prorate.mjs amend    --start YYYY-MM-DD --end YYYY-MM-DD --effective YYYY-MM-DD (--delta <minor> | --old-total <minor> --new-total <minor>) [--old-total <minor>] [--already-recognized <minor>] [--method daily|monthly] [--remainder largest-remainder|last|first]
  prorate.mjs cancel   --start YYYY-MM-DD --end YYYY-MM-DD --cancel YYYY-MM-DD --total <minor> [--already-recognized <minor>] [--method daily|monthly] [--remainder largest-remainder|last|first]
`;

export function runCli(argv = process.argv.slice(2)) {
  const [command, ...rest] = argv;
  if (!command || command === "--help" || command === "-h") {
    return { exitCode: 0, stdout: HELP_TEXT, stderr: "" };
  }
  try {
    const { values } = parseArgs({
      args: rest,
      strict: true,
      options: {
        start: { type: "string" },
        end: { type: "string" },
        total: { type: "string" },
        effective: { type: "string" },
        cancel: { type: "string" },
        delta: { type: "string" },
        "old-total": { type: "string" },
        "new-total": { type: "string" },
        "already-recognized": { type: "string" },
        method: { type: "string", default: "daily" },
        remainder: { type: "string", default: "largest-remainder" },
      },
    });

    let output;
    if (command === "schedule") {
      output = buildSchedule({
        start: values.start,
        end: values.end,
        totalMinor: values.total,
        method: values.method,
        remainder: values.remainder,
      });
    } else if (command === "amend") {
      output = amendSchedule({
        start: values.start,
        end: values.end,
        effectiveDate: values.effective,
        oldTotalMinor: values["old-total"],
        newTotalMinor: values["new-total"],
        deltaMinor: values.delta,
        alreadyRecognizedMinor: values["already-recognized"],
        method: values.method,
        remainder: values.remainder,
      });
    } else if (command === "cancel") {
      output = cancelSchedule({
        start: values.start,
        end: values.end,
        cancelDate: values.cancel,
        totalMinor: values.total,
        alreadyRecognizedMinor: values["already-recognized"] ?? "0",
        method: values.method,
        remainder: values.remainder,
      });
    } else {
      throw new Error(`unknown command "${command}" (expected schedule, amend, or cancel)`);
    }

    return { exitCode: 0, stdout: `${serializeResult(output)}\n`, stderr: "" };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { exitCode: 1, stdout: "", stderr: `Error: ${message}\n` };
  }
}

if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
) {
  const { exitCode, stdout, stderr } = runCli(process.argv.slice(2));
  if (stdout) process.stdout.write(stdout);
  if (stderr) process.stderr.write(stderr);
  process.exit(exitCode);
}
