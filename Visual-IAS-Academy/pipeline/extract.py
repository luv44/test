"""Stage 1: PDF -> text, and check the script's quoted legal wording really appears in the source."""
import json, sys, re
from pypdf import PdfReader

def extract(pdf):
    return "\n".join(p.extract_text() or "" for p in PdfReader(pdf).pages)

def verify(text, script):
    flat = re.sub(r"\s+", " ", text).lower()
    missing = [q for q in script["must_quote"] if q.lower() not in flat]
    if missing:
        raise SystemExit(f"script quotes wording not found in the PDF: {missing}")
    return True

if __name__ == "__main__":
    t = extract(sys.argv[1]); s = json.load(open(sys.argv[2]))
    verify(t, s); print("PDF text OK,", len(t), "chars; quoted wording verified")
