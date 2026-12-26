import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
import {
  normalizeQuestion,
  questionIssues,
} from "../backend/src/services/questionSchema.js";
import { detectDuplicates } from "../backend/src/services/similarity.js";
import gateway from "../api/questions/[...path].js";

const catalog = JSON.parse(
  fs.readFileSync("src/data/certifications.json", "utf8"),
);
const source = fs
  .readFileSync("src/lib/exam.ts", "utf8")
  .replace(
    /import catalog from .*?;/,
    "const catalog=" + JSON.stringify(catalog) + ";",
  );
const output = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext },
}).outputText;
const { selectQuestions, quotas, canonicalDomain } = await import(
  "data:text/javascript;base64," + Buffer.from(output).toString("base64")
);
const bankId = JSON.parse(
  fs.readFileSync("src/data/banks/gcp-ace-id.json", "utf8"),
);
const bankEn = JSON.parse(
  fs.readFileSync("src/data/banks/gcp-ace-en.json", "utf8"),
);
const normalized = (text) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

test("ACE English and Indonesian banks have 200 unique, publishable questions with zero duplicates", () => {
  assert.equal(bankEn.length, 200);
  assert.equal(bankId.length, 200);
  for (const [lang, bank] of [
    ["en", bankEn],
    ["id", bankId],
  ]) {
    assert.equal(new Set(bank.map((q) => q.id)).size, 200);
    assert.equal(
      new Set(bank.map((q) => normalized(q.prompt))).size,
      200,
      `${lang} duplicate normalized prompts`,
    );
    const seen = [];
    for (const q of bank) {
      assert.equal(q.lang, lang);
      assert.equal(q.examType, "gcp-ace");
      assert.equal(q.status, "approved");
      assert.deepEqual(questionIssues(normalizeQuestion(q)), [], q.id);
      assert.deepEqual(detectDuplicates(q, seen, 0.75), [], q.id);
      assert.equal(
        new Set(
          q.options.map((o) => o.text.toLowerCase().replace(/\s+/g, " ").trim()),
        ).size,
        q.options.length,
        q.id,
      );
      assert.equal(
        new Set(Object.values(q.optionExplanations)).size,
        q.options.length,
        q.id,
      );
      seen.push(q);
    }
  }
});

test("ACE Indonesian translations match English bank 1-to-1 in IDs, domains, option keys, and sources", () => {
  for (let i = 0; i < bankEn.length; i++) {
    const en = bankEn[i];
    const id = bankId[i];
    const suffix = String(i + 1).padStart(3, "0");
    assert.equal(en.id, `gcp_ace_en_${suffix}`);
    assert.equal(id.id, `gcp_ace_id_${suffix}`);
    assert.equal(id.domain, en.domain);
    assert.equal(id.type, en.type);
    assert.deepEqual(id.correctAnswers, en.correctAnswers);
    assert.equal(id.sourceUrl, en.sourceUrl);
    assert.deepEqual(
      id.options.map((o) => o.id),
      en.options.map((o) => o.id),
    );
    assert.notEqual(id.prompt, en.prompt);
  }
});

test("ACE simulations use the 10/15/15/10 domain allocation in both languages and handle legacy domain aliases", () => {
  assert.deepEqual(Object.values(quotas("gcp-ace")), [10, 15, 15, 10]);
  for (const [lang, bank] of [
    ["id", bankId],
    ["en", bankEn],
  ]) {
    const config = {
      examType: "gcp-ace",
      lang,
      mode: "simulation",
      limit: 50,
      duration: 120,
      domains: [],
      content: "all",
    };
    const packet = selectQuestions(bank, config);
    assert.equal(packet.length, 50);
    assert.equal(new Set(packet.map((q) => q.id)).size, 50);
    for (const [domain, expected] of Object.entries(quotas("gcp-ace")))
      assert.equal(
        packet.filter((q) => q.domain === domain).length,
        expected,
      );
  }
  for (const oldDomain of Object.keys(catalog["gcp-ace"].domainAliases)) {
    const selected = selectQuestions(bankId, {
      examType: "gcp-ace",
      lang: "id",
      mode: "practice",
      limit: 3,
      duration: 0,
      domains: [oldDomain],
      content: "all",
    });
    assert.ok(
      selected.every((q) => q.domain === canonicalDomain("gcp-ace", oldDomain)),
    );
  }
});

test("release API publishes and paginates all 200 ACE questions in both languages", async () => {
  const previous = process.env.QUESTION_API_ORIGIN;
  delete process.env.QUESTION_API_ORIGIN;
  try {
    for (const [lang, expected] of [
      ["id", bankId],
      ["en", bankEn],
    ]) {
      const items = [];
      for (const page of [1, 2, 3, 4, 5, 6, 7]) {
        let body, status;
        await gateway(
          {
            method: "GET",
            headers: {},
            url: `/api/questions/approved?examType=gcp-ace&lang=${lang}&limit=30&page=${page}`,
          },
          {
            setHeader() {},
            status(code) {
              status = code;
              return this;
            },
            json(value) {
              body = value;
            },
          },
        );
        assert.equal(status, 200);
        assert.equal(body.total, 200);
        assert.equal(body.source, "release");
        items.push(...body.items);
      }
      assert.deepEqual(
        new Set(items.map((q) => q.id)),
        new Set(expected.map((q) => q.id)),
      );
    }
  } finally {
    if (previous === undefined) delete process.env.QUESTION_API_ORIGIN;
    else process.env.QUESTION_API_ORIGIN = previous;
  }
});
