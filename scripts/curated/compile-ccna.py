import json
import os
import re
from collections import Counter

BATCH_DIR = "D:/AI-Workspace/aws-mock-exam-simulation/scripts/curated/ccna_batches"
OUT_EN = "D:/AI-Workspace/aws-mock-exam-simulation/scripts/curated/ccna-en.json"
OUT_ID = "D:/AI-Workspace/aws-mock-exam-simulation/scripts/curated/ccna-id.json"

ALLOWED_DOMAINS = {
    "Network Fundamentals",
    "Network Access",
    "IP Connectivity",
    "IP Services",
    "Security Fundamentals",
    "Automation and Programmability",
}

def norm(text):
    return re.sub(r"[^\w]+", " ", text.lower()).strip()

merged = []
for i in range(1, 7):
    p = os.path.join(BATCH_DIR, f"out_{i}.json")
    with open(p, encoding="utf8") as f:
        part = json.load(f)
    merged.extend(part)

print(f"Loaded {len(merged)} questions from 6 batches.")

# Deduplicate by normalized English prompt if any edge-case similarity >= 0.75 remains
def tokenize(s):
    return set(re.findall(r"\w+", s.lower()))

seen_en = []
seen_id = []
final_en = []
final_id = []
skipped = []

for item in merged:
    domain = item["domain"].strip()
    assert domain in ALLOWED_DOMAINS, f"Invalid domain {domain} in Q{item['pdfQuestionNumber']}"
    assert item["sourceUrl"].startswith("https://www.cisco.com/"), f"Bad URL in Q{item['pdfQuestionNumber']}"

    tok_en = tokenize(item["prompt_en"])
    tok_id = tokenize(item["prompt_id"])
    dup_en = any(len(tok_en & s) / max(1, len(tok_en | s)) >= 0.75 for s in seen_en)
    dup_id = any(len(tok_id & s) / max(1, len(tok_id | s)) >= 0.75 for s in seen_id)
    if dup_en or dup_id:
        skipped.append((item["pdfQuestionNumber"], "jaccard_dup"))
        continue

    seen_en.append(tok_en)
    seen_id.append(tok_id)
    idx = len(final_en) + 1
    suffix = f"{idx:03d}"

    opts_en = [{"id": o["id"].upper(), "text": o["text"].strip()} for o in item["options_en"]]
    opts_id = [{"id": o["id"].upper(), "text": o["text"].strip()} for o in item["options_id"]]
    assert len({o["text"].lower() for o in opts_en}) == len(opts_en), f"Dup opt_en in Q{item['pdfQuestionNumber']}"
    assert len({o["text"].lower() for o in opts_id}) == len(opts_id), f"Dup opt_id in Q{item['pdfQuestionNumber']}"

    exp_opts_en = {k.upper(): v.strip() for k, v in item["optionExplanations_en"].items()}
    exp_opts_id = {k.upper(): v.strip() for k, v in item["optionExplanations_id"].items()}
    assert len(set(exp_opts_en.values())) == len(opts_en), f"Dup optionExp_en in Q{item['pdfQuestionNumber']}"
    assert len(set(exp_opts_id.values())) == len(opts_id), f"Dup optionExp_id in Q{item['pdfQuestionNumber']}"

    base = {
        "examType": "ccna",
        "domain": domain,
        "type": item["type"],
        "correctAnswers": [a.upper() for a in item["correctAnswers"]],
        "sourceUrl": item["sourceUrl"].strip(),
        "verifiedAt": "2026-12-09",
        "version": 1,
        "difficulty": "intermediate",
        "status": "approved",
        "sourceRef": "cisco-200-301-ccna-v7.8-pdf",
    }

    final_en.append({
        "id": f"ccna_en_{suffix}",
        **base,
        "lang": "en",
        "prompt": item["prompt_en"].strip(),
        "options": opts_en,
        "explanation": item["explanation_en"].strip(),
        "optionExplanations": exp_opts_en,
    })
    final_id.append({
        "id": f"ccna_id_{suffix}",
        **base,
        "lang": "id",
        "prompt": item["prompt_id"].strip(),
        "options": opts_id,
        "explanation": item["explanation_id"].strip(),
        "optionExplanations": exp_opts_id,
    })

with open(OUT_EN, "w", encoding="utf8") as f:
    json.dump(final_en, f, indent=2, ensure_ascii=False)
with open(OUT_ID, "w", encoding="utf8") as f:
    json.dump(final_id, f, indent=2, ensure_ascii=False)

print(f"Compiled {len(final_en)} EN and {len(final_id)} ID CCNA questions (skipped {len(skipped)}: {skipped}).")
print("Domain distribution:", Counter(q["domain"] for q in final_en))
